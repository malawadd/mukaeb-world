import { mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';

const rate = 48_000;
const chunkSize = 480;
const direction = [
  'You are the adult Mukaeb, telling his own story in an adventure trailer.',
  'Grounded, warm, and quietly adventurous American English. Moderate pace, natural breaths.',
  'Only speak the supplied line, exactly as written, once. Read every word. No greeting or commentary.',
  'Pronounce Bram to rhyme with ram, Rafi as RAH-fee, and Saif as SAYF, rhyming with safe.',
].join(' ');

export function canonical(text) {
  return text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

function readCue(file) {
  let sampleRate, channels, data;
  for (let index = 12; index + 8 <= file.length;) {
    const size = file.readUInt32LE(index + 4);
    const type = file.toString('ascii', index, index + 4);
    if (type === 'fmt ') {
      channels = file.readUInt16LE(index + 10);
      sampleRate = file.readUInt32LE(index + 12);
      if (file.readUInt16LE(index + 8) !== 1 || file.readUInt16LE(index + 22) !== 16) throw Error('The native trigger must be a PCM16 WAV.');
    }
    if (type === 'data') data = file.subarray(index + 8, index + 8 + size);
    index += 8 + size + size % 2;
  }
  if (!sampleRate || !channels || !data) throw Error('The native trigger WAV has no sample data.');
  const samples = new Int16Array(Math.floor(data.length / 2 / channels * rate / sampleRate));
  for (let index = 0; index < samples.length; index++) {
    samples[index] = data.readInt16LE(Math.floor(index * sampleRate / rate) * channels * 2);
  }
  return samples;
}

export async function voiceDependencies(outDir) {
  const labs = resolve(process.env.MUKAEB_LABS_DIR ?? '../../../labs');
  const fieldwork = join(labs, 'Fieldwork_Engineering_Studio');
  const workspace = join(outDir, 'native-session');
  await mkdir(workspace, { recursive: true });
  const binding = process.env.MUKAEB_WRTC_MODULE ?? join(labs, '.runtime/voice-client/node_modules/@roamhq/wrtc/lib/index.js');
  const [{ connect }, webRtc, cue] = await Promise.all([
    import(pathToFileURL(join(fieldwork, 'server/codex.mjs')).href),
    import(pathToFileURL(binding).href),
    readFile(join(fieldwork, 'public/audio/native-voice-preview-cue.wav')),
  ]);
  return { connect, wrtc: webRtc.default, cue: readCue(cue), workspace };
}

export async function getVoices(deps) {
  const rpc = await deps.connect(deps.workspace, { experimental: true });
  try {
    const result = await rpc.request('thread/realtime/listVoices');
    return result?.voices?.v3 ?? [];
  } finally { rpc.close(); }
}

export async function nativeTake(deps, voice, line, mode = 'speech') {
  const { wrtc, cue, workspace } = deps;
  const rpc = await deps.connect(workspace, { experimental: true });
  const peer = new wrtc.RTCPeerConnection();
  const events = peer.createDataChannel('oai-events');
  const source = new wrtc.nonstandard.RTCAudioSource();
  const track = source.createTrack();
  peer.addTrack(track);
  const sinks = [];
  const chunks = [];
  const transcripts = [];
  const outputTranscript = [];
  let threadId, active = false, failure, ended = false, meaningful = 0, lastSound = 0, cueOffset = -1, clock;

  async function until(predicate, milliseconds, description) {
    const deadline = Date.now() + milliseconds;
    while (!predicate() && Date.now() < deadline) {
      if (failure) throw failure;
      await wait(70);
    }
    if (failure) throw failure;
    if (!predicate()) throw Error(`Native Codex ${description} timed out.`);
  }

  events.onopen = () => {
    clock = setInterval(() => {
      const frame = new Int16Array(chunkSize);
      if (cueOffset >= 0 && cueOffset < cue.length) frame.set(cue.subarray(cueOffset, cueOffset + chunkSize));
      if (cueOffset >= 0) cueOffset += chunkSize;
      source.onData({ samples: frame, sampleRate: rate, bitsPerSample: 16, channelCount: 1, numberOfFrames: chunkSize });
    }, 10);
  };
  events.onmessage = ({ data }) => {
    let message;
    try { message = JSON.parse(data); } catch { return; }
    if (message.type === 'session.started') active ||= message.session?.status === 'active';
    if (message.type === 'error') failure = Error('Native voice returned a speech error.');
    if (message.type === 'output_transcript.added') outputTranscript.push(message.item?.text ?? message.text ?? '');
    if (message.type === 'turn.done' && message.turn?.role === 'assistant') ended = true;
  };
  peer.ontrack = ({ track: remote }) => {
    if (remote.kind !== 'audio') return;
    const sink = new wrtc.nonstandard.RTCAudioSink(remote);
    sinks.push(sink);
    sink.ondata = ({ samples, sampleRate, channelCount }) => {
      if (!sampleRate || !channelCount) {
        failure = Error('Native audio format is invalid.');
        return;
      }
      const mono = new Int16Array(Math.floor(samples.length / channelCount * rate / sampleRate));
      for (let index = 0; index < mono.length; index++) {
        const frame = Math.floor(index * sampleRate / rate) * channelCount;
        let sum = 0;
        for (let channel = 0; channel < channelCount; channel++) sum += samples[frame + channel];
        mono[index] = Math.round(sum / channelCount);
      }
      if (mono.some(sample => Math.abs(sample) > 160)) { meaningful++; lastSound = Date.now(); }
      chunks.push(mono);
    };
  };
  const unsubscribe = rpc.on(({ method, params = {} }) => {
    if (params.threadId && threadId && params.threadId !== threadId) return;
    if (method === 'thread/realtime/started') active = true;
    if (method === 'bridge/error' || method === 'thread/realtime/error') {
      failure = Error('Native Codex realtime connection failed.');
    }
    if (method === 'thread/realtime/sdp' && typeof params.sdp === 'string') {
      void peer.setRemoteDescription({ type: 'answer', sdp: params.sdp }).catch(error => { failure = error; });
    }
    const segment = method === 'thread/realtime/item/completed' && params.item?.type === 'transcriptSegment'
      ? params.item : method === 'thread/realtime/transcript/done' ? params : null;
    if (segment?.role === 'assistant' && typeof segment.text === 'string') transcripts.push(segment.text);
  });

  try {
    const takeInstructions = `${direction} When asked for the voice preview, say only this line: ${line}`;
    await peer.setLocalDescription(await peer.createOffer());
    const thread = await rpc.request('thread/start', {
      cwd: workspace, sandbox: 'read-only', approvalPolicy: 'never', ephemeral: true, developerInstructions: direction,
    });
    threadId = thread?.thread?.id;
    if (!threadId) throw Error('Native Codex did not return a thread.');
    await rpc.request('thread/realtime/start', {
      threadId, version: 'v3', outputModality: 'audio', voice, includeStartupContext: false,
      transport: { type: 'webrtc', sdp: peer.localDescription.sdp }, prompt: takeInstructions,
      realtimeStartInstructions: takeInstructions,
      initialItems: [{ role: 'developer', text: takeInstructions }], clientManagedHandoffs: true,
    }, 30_000);
    await until(() => events.readyState === 'open' && peer.connectionState === 'connected' && active, 25_000, 'voice connection');
    if (mode === 'speech') {
      await rpc.request('thread/realtime/appendText', { threadId, role: 'developer', text: takeInstructions });
      await rpc.request('thread/realtime/appendSpeech', { threadId, text: `Please read this narration aloud exactly. Begin now, saying only these words: ${line}` });
    } else cueOffset = 0;
    await until(() => meaningful > 25 && (ended || transcripts.length) && Date.now() - lastSound > 650, 28_000, 'spoken line');
    const alternatives = [...transcripts, ...outputTranscript, outputTranscript.join(' ')];
    const transcript = alternatives.find(text => canonical(text) === canonical(line));
    if (!transcript && (mode !== 'speech' || alternatives.some(text => text.trim()))) {
      throw Error(`Native narration drifted: ${alternatives.filter(Boolean).slice(-1)[0] ?? 'no final transcript'}`);
    }
    const first = chunks.findIndex(samples => samples.some(sample => Math.abs(sample) > 140));
    const last = chunks.findLastIndex(samples => samples.some(sample => Math.abs(sample) > 140));
    const trimmed = chunks.slice(Math.max(0, first - 11), Math.min(chunks.length, last + 17));
    const pcm = Buffer.concat(trimmed.map(samples => Buffer.from(samples.buffer)));
    return { pcm, transcript: transcript ?? null, meaningfulFrames: meaningful, seconds: pcm.length / (2 * rate), mode };
  } finally {
    clearInterval(clock);
    unsubscribe();
    for (const sink of sinks) sink.stop();
    track.stop();
    peer.close();
    if (threadId && !rpc.closed) await rpc.request('thread/realtime/stop', { threadId }, 2500).catch(() => {});
    rpc.close();
  }
}

export function wav(pcm) {
  const header = Buffer.alloc(44);
  header.write('RIFF'); header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVEfmt ', 8); header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write('data', 36); header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}
