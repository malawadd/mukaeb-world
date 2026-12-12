import { Container, Graphics } from 'pixi.js';
import type { MukaebAppearance } from '../../character/appearance';
import type { GearId } from '../../dungeons/catalog';
import { makeAvatarSprite } from '../../free-roam/renderers/avatarSprite';
import type { CubeArt } from '../../free-roam/renderers/cubeArt';
import { makeLandscapePaint, paintGround, paintSolids, shadeActor, shadeFootprint } from '../../free-roam/renderers/overheadArt';
import { makeOverheadMaterials } from '../../free-roam/renderers/overheadMaterials';
import type { PropGroup } from '../../free-roam/renderers/storybookKit';
import { paintWindframe } from '../../free-roam/renderers/vehicleArt';
import { castShade } from '../../playground/renderers/castShade';
import { depth, project } from '../../playground/renderers/projection';
import { createSurface } from '../../playground/renderers/surface';
import type { SpringRenderer, SpringScenery } from '../rendererTypes';
import { paintsOnGround, paintSpringGroundShades } from './groundShades';
import { overheadWater } from './overheadWater';
import { springPlayback } from './playback';
import { springSun } from './surfaceArt';
import { projectSurface } from './surfaceProjection';

const sortOrder = (x: number, y: number, z: number) => depth(x, z) + y * .49;
const entryCover = new Set(['spring-arrival-arch', 'spring-arrival-cornice']);
type Artwork = { group: PropGroup; graphics: Graphics };

export async function mount(host: HTMLElement, appearance: MukaebAppearance, scene: SpringScenery, onUnavailable: () => void,
  gear: GearId = 'bare'): Promise<SpringRenderer> {
  const room = scene.interior;
  const surface = await createSurface(host, { onUnavailable }, { background: room?.background ?? 0xc4dce0, world: '2d' });
  const avatar = makeAvatarSprite(appearance, gear);
  const materials = makeOverheadMaterials();
  const water = surface.settings.materials ? overheadWater() : undefined;
  let destroyed = false;
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    avatar.destroy();
    surface.destroy();
    water?.destroy();
    materials.destroy();
  }

  try {
    const layer = new Container();
    const ground = new Graphics();
    const paving = new Container({ sortableChildren: true });
    const groundEffects = new Container({ sortableChildren: true });
    const shade = new Graphics();
    const contact = new Graphics();
    const props = new Container({ sortableChildren: true });
    const wings = new Graphics();
    const art = new Map<string, Artwork>();
    const live = new Map<string, Graphics>();
    surface.app.stage.addChild(layer);
    surface.app.stage.eventMode = 'none';
    layer.addChild(ground, paving, groundEffects);
    if (!room && surface.settings.shade2d) layer.addChild(castShade(scene.art.flatMap(group => group.boxes), springSun, scene.heightAt));
    layer.addChild(shade, contact, props);
    props.addChild(wings, avatar.sprite);
    materials.setStyle('sunlit');
    const paint = makeLandscapePaint({ lift: room ? .06 : .055, shade: room ? .96 : .92, tint: room?.tint ?? 0xfffbef }, materials);
    paintGround(ground, scene.tiles, paint, 'sand');
    for (const group of scene.art) {
      const graphics = new Graphics();
      paintSolids(graphics, group.boxes, paint);
      graphics.zIndex = sortOrder(group.x, group.y, group.z);
      art.set(group.id, { group, graphics });
      if (paintsOnGround(group, scene.heightAt)) paving.addChild(graphics);
      else props.addChild(graphics);
    }
    for (const mesh of scene.surfaces ?? []) {
      const graphics = projectSurface(mesh, water);
      if (graphics) (mesh.ground ? paving : props).addChild(graphics);
    }
    paintSpringGroundShades(shade, scene);

    let x = 0, y = 0, z = 0, zoom = 0, previous = 0;
    let recenter: number | undefined;
    return {
      draw(player, frame, effects) {
        surface.draw(() => {
          const { width, height } = surface.size;
          const { zoom: offset = 1, recenter: nextCenter } = frame.camera ?? {};
          const dt = Math.max(0, Math.min(.1, frame.elapsed - previous));
          const ease = !zoom || frame.reducedMotion || recenter !== nextCenter || frame.elapsed < previous ? 1 : 1 - Math.exp(-8.2 * dt);
          const floor = scene.heightAt(player.x, player.z);
          const air = Math.max(0, player.y - floor);
          const base = Math.max(15, Math.min(width / 34, height / 29, 28));
          const requested = base / (offset * (1 + Math.min(.68, air * .021)));
          const focus = frame.workFocus ?? { x: player.x, y: floor + air * .64, z: player.z - (room ? 2.1 : 8.3) };
          x += (focus.x - x) * ease;
          y += (focus.y - y) * ease;
          z += (focus.z - z) * ease;
          zoom += (requested - zoom) * ease;
          previous = frame.elapsed;
          recenter = nextCenter;
          const center = project(x, y, z);
          layer.scale.set(zoom);
          water?.draw(frame.reducedMotion ? 0 : frame.elapsed);
          layer.position.set(width * .48 - center.x * zoom, height * .55 - center.y * zoom);

          for (const { group, graphics } of art.values()) {
            const cover = group.cutaway;
            const reach = entryCover.has(group.id) && player.z <= group.z ? 5.6 : (cover?.depth ?? 0) * .5 + .4;
            const inside = cover && player.y + 1.2 < cover.bottom ? Math.min(
              cover.width * .5 + .4 - Math.abs(player.x - group.x), reach - Math.abs(player.z - group.z),
            ) : 0;
            const roof = group.roof || group.id.endsWith('-roof');
            const opacity = roof ? 1 - Math.min(1, Math.max(0, inside / .65)) : inside > 0 ? .24 : 1;
            graphics.visible = opacity > .025;
            graphics.alpha = opacity;
          }
          contact.clear();
          const seen = new Set<string>();
          for (const group of effects) {
            shadeActor(contact, group);
            seen.add(group.id);
            let graphics = live.get(group.id);
            if (!graphics) {
              graphics = new Graphics();
              live.set(group.id, graphics);
              (group.groundEffect ? groundEffects : props).addChild(graphics);
            }
            graphics.zIndex = sortOrder(group.x, group.y, group.z) + .015;
            paintSolids(graphics.clear(), group.boxes);
          }
          for (const [key, graphics] of live) {
            if (seen.has(key)) continue;
            graphics.destroy();
            live.delete(key);
          }
          shadeFootprint(contact, { x: player.x + .12, y: floor, z: player.z - .10 },
            .72 + Math.min(.67, air * .045), Math.max(.08, .29 - air * .007));
          avatar.applyPlayback(player, player.yaw, springPlayback(player, frame));
          const playerDepth = sortOrder(player.x, player.y, player.z);
          avatar.sprite.zIndex = playerDepth + .02;
          wings.visible = player.ride === 'flight';
          if (wings.visible) {
            const parts: CubeArt[] = [];
            paintWindframe(parts, player, frame.elapsed, frame.reducedMotion);
            paintSolids(wings.clear(), parts);
            wings.zIndex = playerDepth - .03;
          }
        });
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
}
