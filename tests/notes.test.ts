import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  asOwner,
  asUser,
  pool,
  ACME,
  GLOBEX,
  ALICE,
  BOB,
  CAROL,
} from "./helpers";

const ACME_NOTE_ID = "33333333-3333-3333-3333-333333333333";
const GLOBEX_NOTE_ID = "44444444-4444-4444-4444-444444444444";

beforeAll(async () => {
  await asOwner("delete from notes");

  await asOwner(
    `
    insert into notes (id, group_id, author_id, body)
    values
      ($1, $2, $3, $4),
      ($5, $6, $7, $8)
    `,
    [
      ACME_NOTE_ID,
      ACME,
      ALICE,
      "Acme private note",
      GLOBEX_NOTE_ID,
      GLOBEX,
      BOB,
      "Globex private note",
    ]
  );
});

afterAll(async () => {
  await asOwner("delete from notes");
  await pool.end();
});

describe("notes", () => {
  it("a member sees only their own group's notes", async () => {
    const aliceRows = await asUser(ALICE, async (q) => {
      return (await q("select id, group_id, body from notes order by body")).rows;
    });

    expect(aliceRows).toHaveLength(1);
    expect(aliceRows[0].group_id).toBe(ACME);
    expect(aliceRows[0].body).toBe("Acme private note");

    const bobRows = await asUser(BOB, async (q) => {
      return (await q("select id, group_id, body from notes order by body")).rows;
    });

    expect(bobRows).toHaveLength(1);
    expect(bobRows[0].group_id).toBe(GLOBEX);
    expect(bobRows[0].body).toBe("Globex private note");

    const carolRows = await asUser(CAROL, async (q) => {
      return (await q("select id, group_id, body from notes order by body")).rows;
    });

    expect(carolRows).toHaveLength(2);
  });

  it("a user can insert a note into their own group", async () => {
    const inserted = await asUser(ALICE, async (q) => {
      return (
        await q(
          `
          insert into notes (group_id, author_id, body)
          values ($1, $2, $3)
          returning group_id, author_id, body
          `,
          [ACME, ALICE, "Alice own group note"]
        )
      ).rows[0];
    });

    expect(inserted.group_id).toBe(ACME);
    expect(inserted.author_id).toBe(ALICE);
    expect(inserted.body).toBe("Alice own group note");
  });

  it("a user cannot insert a note into a group they don't belong to", async () => {
    await expect(
      asUser(ALICE, async (q) => {
        await q(
          `
          insert into notes (group_id, author_id, body)
          values ($1, $2, $3)
          `,
          [GLOBEX, ALICE, "Wrong tenant note"]
        );
      })
    ).rejects.toThrow();
  });

  it("a user cannot spoof another author", async () => {
    await expect(
      asUser(ALICE, async (q) => {
        await q(
          `
          insert into notes (group_id, author_id, body)
          values ($1, $2, $3)
          `,
          [ACME, BOB, "Spoofed author note"]
        );
      })
    ).rejects.toThrow();
  });
});