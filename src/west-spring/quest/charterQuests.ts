import { advance as go, chapter as at, type QuestBook, type QuestDefinition } from './questTypes';
import { twoMarks } from './twoMarks';

const households = { id: 'household-slate', label: 'Households’ slate', color: 0x6bb488 } as const;
const contract = { id: 'contract-slate', label: 'Caravan slate', color: 0xd58f4e } as const;
const brake = { id: 'brake-shoe', label: 'Brass brake shoe', color: 0xd09449, weight: 'heavy' } as const;
const reserve = { id: 'water-cask', label: 'Sealed reserve cask', color: 0x48838c, weight: 'heavy' } as const;
const produce = { id: 'produce-crate', label: 'Vented fruit crate', color: 0xb97545, weight: 'heavy' } as const;
const strap = { id: 'spare-strap', label: 'Spare axle lash', color: 0xa77850 } as const;

export const manifest: QuestDefinition = {
  id: 'manifest', title: 'The First Manifest', entry: 'welcome',
  summary: 'The caravan has one free axle and two orders. Decide whose cargo earns the first place.',
  nodes: {
    welcome: at('Meet Sana under the blue pennant on the east side of Caravan Terrace.', 'sana',
      'I’m Sana. The old spring gate leads to the lake. The orange chimneys stand over Kiln Court and my flag marks the road home. Zahra has two orders for one wagon. Hear both before you pledge our work.',
      go('listen', 'Take the manifest job', 'orders', 'Zahra is at the provisions rack on the west side of the paved road.', { sets: ['firstWelcome'] })),
    orders: at('Ask Zahra what the caravan is short of.', 'manifest-zahra',
      'The guesthouse wants its water and dry goods before the trade crate leaves. The caravan contract pays for a replacement brake at the intake. Read the claim at the green guest door and the contract by the blue loading shade. Then tell me what you are willing to delay.',
      go('inspect', 'Read both claims', 'claims', 'Read the green guesthouse petition and the blue freight contract. Either can come first.')),
    claims: { objective: 'Read both claims, then check the water reserve with Kamal.', visits: [
      { site: 'manifest-petition', detail: 'Five residents pressed a leaf into this clay tab. The guest rooms are full. One jar station is already dry.', choices: [
        { id: 'house', label: 'Record the household claim', notice: 'Five signatures and an empty jar stamp. Keep the citation for Kamal.', sets: ['houseClaim'] },
      ] },
      { site: 'manifest-freight', detail: 'The tablet shows a full-length axle, a sun seal, and an advance for metalwork. The buyer accepts a raw lot or an inspected lot at different prices.', choices: [
        { id: 'contract', label: 'Record the buyer’s terms', notice: 'The buyer’s advance could pay the intake crew.', sets: ['buyerClaim'] },
      ] },
      { site: 'manifest-kamal', detail: 'I can support the first order. We need to repair the intake before we guarantee the second. Put both claims in front of Zahra, so the delay has a name.', choices: [
        go('brief', 'Confirm both claims with Kamal', 'priority', 'Return to Zahra and choose which slate you will carry to Sana.', { needs: ['houseClaim', 'buyerClaim'] }),
      ] },
    ] },
    priority: at('Choose a loading priority at Zahra’s rack.', 'manifest-zahra',
      'Households first means protected kitchen and guest rations and a smaller market advance. Contract first brings enough marks for better parts, with the household allotment following after the run. Carry the slate you mean to sign.',
      go('home', 'Protect the household allotment', 'household', 'Carry the green slate to Sana’s desk.', { take: households }),
      go('trade', 'Commit to the caravan contract', 'contract', 'Carry the ochre slate to Sana’s desk.', { take: contract })),
    household: at('Deliver the household slate to Sana.', 'sana', 'I’ll post the households in the first lane. Make sure the spring crew can actually meet that promise.',
      go('sign', 'Sign the household manifest', 'done', 'Residents are first in the loading order. Rima needs help at the intake gorge.', { deliver: households.id, sets: ['manifestSigned', 'householdsFirst'], reward: 2 })),
    contract: at('Deliver the caravan slate to Sana.', 'sana', 'The buyer gets the first load. If the waterworks fail, we’ll explain that to the guests ourselves.',
      go('sign', 'Sign the caravan manifest', 'done', 'Freight is first in the loading order. Find Rima at the intake gorge.', { deliver: contract.id, sets: ['manifestSigned', 'contractFirst'], reward: 4 })),
  },
};

export const intake: QuestDefinition = {
  id: 'intake', title: 'The Weight of Water', entry: 'brief', requires: ['manifestSigned'],
  summary: 'Read a previous flood from the stone, repair a counterweight and choose where the restored water goes.',
  nodes: {
    brief: at('Take the west service road to Rima’s lower workshop.', 'intake-tech',
      'Our brake is worn to one face. Find the old flood register by the lower steps and ask Safir up at the refuge how deep it ran. The wide ramp is the safe way back with heavy brass.',
      go('start', 'Ask where the brake failed', 'survey', 'Start at the flood register, then climb to Safir and read the two-colored header gauge.')),
    survey: { objective: 'Read the flood register, check the high gauge and ask Safir about the red band.', visits: [
      { site: 'intake-register', detail: 'The chisel marks show the old flood crest reached the red band on the far side. The lower bypass was still clear when the brake slipped.', choices: [
        { id: 'note', label: 'Copy the flood mark', notice: 'Recorded red as the flood crest.', sets: ['intakeFlood'] },
      ] },
      { site: 'intake-gauge', detail: 'Water touches teal. The red ring above it is bone dry. A switchboard here controls the release toward the town, not the lower brake.', choices: [
        { id: 'note', label: 'Read the present gauge', notice: 'The current level is teal. The red band is above it.', sets: ['intakeMeasured'] },
      ] },
      { site: 'intake-refuge', detail: 'I heard that brake knock three times. The lower face is split. Put the new face in with the long lip down, then set the brake for the current gauge, not the flood line.', choices: [
        { id: 'note', label: 'Record Safir’s repair advice', notice: 'Long lip down. Set the brake to teal.', sets: ['intakeWitness'] },
      ] },
      { site: 'intake-tech', detail: 'Tell me the current band and the old mark, so we use the right shoe.', choices: [
        go('shoe', 'Collect the replacement brake shoe', 'repair', 'Carry the brass shoe up the broad ramp to the counterweight.',
          { needs: ['intakeFlood', 'intakeMeasured', 'intakeWitness'], take: brake }),
      ] },
    ] },
    repair: at('Fit the bronze brake below the counterweight.', 'intake-counterweight',
      'The old face has a down-facing lip. The lower notch is engraved teal. The high notch is stained red.',
      { id: 'bad', label: 'Seat against the red flood notch', notice: 'The shoe rocks in the high notch. Lift it clear and try the present-water notch.' },
      go('good', 'Seat the long lip down in the teal notch', 'release', 'The counterweight holds. Climb to the header gauge and choose the first release.',
        { deliver: brake.id, sets: ['brakeFitted'] })),
    release: at('Open one branch from the high gauge.', 'intake-gauge',
      'The teal branch gives the old citrus terraces a deep soak. The brass bypass first fills the municipal troughs and reed presses, with enough left for one side of the orchard.',
      go('deep', 'Open the citrus headrace', 'verify', 'The teal headrace is flowing. Report the release to Safir.', { sets: ['deepRelease'] }),
      go('bypass', 'Open the town bypass', 'verify', 'The brass bypass is flowing. Report the release to Safir.', { sets: ['townRelease'] })),
    verify: at('Read back the release to Safir at the refuge.', 'intake-refuge',
      'I can see the new flow from here. I’ll keep people off the lower spillway and send the reading to Meryem. She will need someone at each turnout.',
      go('confirm', 'Confirm the intake is safe', 'done', 'Reach the growers’ station by the east orchard road.', { sets: ['intakeCleared'], reward: 6 })),
  },
};

export const water: QuestDefinition = {
  id: 'waterworks', title: 'Two Beds, One Spring', entry: 'teach', requires: ['intakeCleared'],
  summary: 'Operate the new eastern waterworks. Balance the nursery and sale beds under live pressure.',
  nodes: {
    teach: at('Find Meryem north of Kiln Court.', 'irrigation-advisor',
      'We can raise next season’s seedlings or fill this season’s sale baskets, and I need both in the end. Near the inlet stand two turnout paths and a return grate. Watch the gauge. If the return is clogged, fix it or stagger the draw.',
      go('take', 'Take charge of the two beds', 'run', 'Use the valves and return grate in the orchard waterworks.', { sets: ['irrigationAccepted'] })),
    run: at('Water both beds at the irrigation controls. Then report to Meryem.', 'irrigation-advisor',
      'A weak return means less supply than the gauge suggests. Make sure both wet gauges settle before you count the crop.',
      go('confirm', 'Report both settled beds', 'dispose', 'Both crops are ready. Take the first-growth decision at Razan’s forecourt.', { needs: ['irrigationProved'] })),
    dispose: at('Tell Razan which output will leave the new orchard first.', 'charter-kiln',
      'The nursery gives us another planting without buying stock. The sale beds can fill the caravan’s open crate. I’ll stamp the crates so no one can quietly switch them.',
      go('seed', 'Hold the first stock for seedlings', 'done', 'The first crop goes to the nursery rack.', { sets: ['waterReady', 'nurseryReserved'], reward: 5 }),
      go('sell', 'Stamp a lot for the caravan', 'done', 'A stamped produce lot joins the market inventory.', { sets: ['waterReady', 'marketCrops'], reward: 8 })),
  },
};

export const kite: QuestDefinition = {
  id: 'kite', title: 'Above the Orchard', entry: 'teach', requires: ['firstWelcome'],
  summary: 'Restore a high signal by reading the orchard wind and reaching the platform by one of two routes.',
  nodes: {
    teach: at('Meet Suhail under the orange kite by Kiln Court.', 'kite-base',
      'Our high signal tells the wagon line whether the cliff road is open. Take the three hanging gold hoops with a windframe, or read the three ochre posts that mark the walking ascent. At the last station, land or walk in to speak to Jouri.',
      go('sky', 'Take the windframe route', 'course', 'Launch in the clear. Fly through the suspended gold hoops in order.', { sets: ['kiteSky'] }),
      go('foot', 'Follow the foot survey', 'course', 'Follow the ochre posts along the climbing ridge road.', { sets: ['kiteFoot'] })),
    course: at('Complete all three route marks, then meet Jouri at the high platform.', 'kite-landing',
      'A steady signal has three readings. If you lose a hoop, take the lower trail and climb back to it. I’ll raise the new flag when you have the full line.',
      go('light', 'Raise Jouri’s high flag', 'relay', 'The high flag is up. Answer it from the low signal mast.', { needs: ['kiteReadings'], sets: ['kiteRaised'] })),
    relay: at('Answer the high flag from the low mast.', 'kite-return',
      'A split-tail high flag signals a clear road. The shutters on this mast let you send the same warning down the orchard approach.',
      go('respond', 'Post the split-tail signal', 'done', 'The high road and orchard approach both read clear.', { sets: ['kiteResolved'], reward: 7 })),
  },
};

export const freight: QuestDefinition = {
  id: 'freight', title: 'A Wagon Worth the Road', entry: 'harness', requires: ['waterReady', 'auditCleared'],
  summary: 'Pick the load the road can carry and prove the lashings before dispatch.',
  nodes: {
    harness: at('See Rafi at the red harness rack on Caravan Terrace.', 'freight-rafi',
      'A new root at the road bend will catch a hanging strap. We can take the long paved lane with the heavy reserve or fit a vented crate on the inner lane. Inspect the spare lash before you load anything.',
      go('go', 'Walk the spare harness station', 'inspect', 'The spare hanger stands west of the main road, beyond Caravan Terrace.')),
    inspect: at('Check the roadside spare harness west of the freight lane.', 'freight-spare',
      'The narrow loop holds the vented crate. A second lash fits the reserve cask on the wider deck. The old line would slip under weight.',
      go('note', 'Take the sound axle lash', 'strap', 'Carry the lash to the packing lanes to fit it.', { take: strap })),
    strap: at('Fit the sound lash at the freight packing lanes.', 'freight-load',
      'Secure it to the outside anchor. You can inspect the wagon after you decide what rides on it.',
      go('fit', 'Secure the outside anchor', 'load', 'Choose one load and carry it to the road inspector.', { deliver: strap.id, sets: ['freightLashed'] })),
    load: at('Choose the outbound cargo at the packing lanes.', 'freight-load',
      'The heavy cask protects the crew against water trouble and uses the wide outside deck. The vented fruit crate fits the inner deck and sells for more. Both reach the same gate.',
      go('water', 'Take the reserve cask', 'cask', 'Use the broad paved road to the inspection gate.', { take: reserve }),
      go('fruit', 'Take the vented crate', 'fruit', 'Use either clear foot lane to the inspection gate.', { take: produce })),
    cask: at('Seat the reserve cask in the low cradle at the test gate.', 'freight-test',
      'The tall rack sways before the wagon even starts. There is a low cradle between the wheels for the cask.',
      { id: 'bad', label: 'Try the tall rack', notice: 'The rack tips. Take the cask down and fit it in the low cradle.' },
      go('correct', 'Seat the cask in the low cradle', 'drive', 'The low lash holds. Push the loaded wagon around the wide blue course.', { deliver: reserve.id, sets: ['freightWater'] })),
    fruit: at('Seat the vented crate behind the axle at the test gate.', 'freight-test',
      'The narrow loop keeps fruit from shifting onto the brake. The front has room, but its lash is shaped for a jar.',
      { id: 'bad', label: 'Try the front jar lash', notice: 'The crate turns inside the lash. Use the matching narrow loop.' },
      go('correct', 'Latch the crate behind the axle', 'drive', 'The narrow loop holds. Push the loaded wagon around the orange course.', { deliver: produce.id, sets: ['freightFruit'] })),
    drive: { objective: 'Push the loaded cart through its three course markers, then see Ghazal.', visits: [
      { site: 'freight-test', detail: 'Push with the movement keys. Shift adds speed on a straight. Ease off for the marked inspection corners. If you have to park the cart, return here and make another run.', choices: [
        { id: 'board', label: 'Take the cart handles', notice: 'Follow the bright yard posts. Ease off Shift when you reach a turn.', sets: ['freightPractice'] },
      ] },
      { site: 'freight-ready', detail: 'I’ll sign once both wheels have followed the course and the load is still between the lashings.', choices: [
        go('clear', 'Sign the axle test', 'done', 'The departure terms are ready at Sana’s desk.',
          { needs: ['wheelTestPassed'], sets: ['freightCleared'], reward: 7 }),
      ] },
    ] },
  },
};

export const springWord: QuestDefinition = {
  id: 'spring-word', title: 'The Spring’s Word', entry: 'read', requires: ['freightCleared'],
  summary: 'Reconcile the village’s promises, dispatch the caravan and see the next shift respond.',
  nodes: {
    read: at('Return to Sana to seal the caravan’s terms.', 'sana',
      'We have a working intake, an inspected load, and the first promise you signed. You can leave the next wagon to the same terms, or open its spare space to the guesthouse and growers in exchange for a smaller advance.',
      go('service', 'Reserve next wagon space for the village', 'departure', 'Take the blue space token to Tariq at the south gate.',
        { sets: ['villageCharter'], take: { id: 'seal', color: 0x448899, label: 'Village space token' } }),
      go('trade', 'Keep the next wagon on contract', 'departure', 'Take the ochre contract token to Tariq at the south gate.',
        { sets: ['tradeCharter'], take: { id: 'seal', color: 0xda8a55, label: 'Contract token' } })),
    departure: at('Hand Tariq the signed seal at the south caravan gate.', 'departure',
      'The axle passed and the road is clear. I’ll speak for the pledge on this token at the next stop. Find Sana after I move through the gate. She’ll tell you what we begin tomorrow.',
      go('send', 'Hand over the seal and send the wagon', 'after', 'The wagon has begun its route out of West Spring. Check in with Sana.', { deliver: 'seal', sets: ['wagonDeparted'] })),
    after: at('Listen to Sana’s report on the next shift.', 'sana',
      'We took a broken gate and a disputed order and made a road out of them. Look at the crew yard tomorrow. The color on the board tells the next shift whose cargo moves first.',
      go('done', 'Close the local charter', 'done', 'The spring keeps your signed charter. Open the journal to revisit the residents’ work.', { sets: ['charterSigned'], reward: 10 })),
  },
};

export const charterQuests = [manifest, intake, water, kite, freight, springWord];

const charterOrder = [manifest, intake, water, twoMarks, freight, springWord];

export function nextCharterOrder(book: Pick<QuestBook, 'flags' | 'progress'>, completed: string) {
  const index = charterOrder.findIndex(order => order.id === completed);
  if (index < 0) return undefined;
  const open = (order: QuestDefinition) => book.progress[order.id] !== 'done' && order.requires?.every(flag => book.flags[flag]);
  return charterOrder.slice(index + 1).find(open)?.id ??
    (completed === twoMarks.id ? charterOrder.slice(1, 3).find(open)?.id : undefined);
}
