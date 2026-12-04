import { schema, SenderError, table, t } from 'spacetimedb/server';
import { isAppearance, parseAppearance } from '../../src/character/appearance';

const playerProfiles = table(
  { public: false },
  {
    identity: t.identity().primaryKey(),
    appearanceJson: t.string(),
  },
);

const spacetimedb = schema({ playerProfiles });
export default spacetimedb;

export const myPlayer = spacetimedb.view(
  { name: 'my_player', public: true },
  t.option(playerProfiles.rowType),
  (ctx) => ctx.db.playerProfiles.identity.find(ctx.sender) ?? undefined,
);

export const saveAppearance = spacetimedb.reducer(
  { appearanceJson: t.string() },
  (ctx, args) => {
    const invalidAppearance = 'Invalid version 1 Mukaeb appearance.';
    if (args.appearanceJson.length > 1024) throw new SenderError(invalidAppearance);

    let incoming: unknown;
    try {
      incoming = JSON.parse(args.appearanceJson);
    } catch {
      throw new SenderError(invalidAppearance);
    }
    if (!isAppearance(incoming)) throw new SenderError(invalidAppearance);

    const appearanceJson = JSON.stringify(parseAppearance(incoming));
    const current = ctx.db.playerProfiles.identity.find(ctx.sender);
    const row = { identity: ctx.sender, appearanceJson };
    if (!current) ctx.db.playerProfiles.insert(row);
    else if (current.appearanceJson !== appearanceJson) ctx.db.playerProfiles.identity.update(row);
  },
);
