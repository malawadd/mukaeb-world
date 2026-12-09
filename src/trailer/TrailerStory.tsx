import { TrailerOrigin } from './TrailerOrigin';
import { TrailerTraining } from './TrailerTraining';

export function TrailerStory({ route }: { route: string }) {
  if (route === '#/trailer/origin') {
    return <TrailerOrigin />;
  }
  return <TrailerTraining lesson={route === '#/trailer/magic' ? 'magic' : 'sword'} />;
}
