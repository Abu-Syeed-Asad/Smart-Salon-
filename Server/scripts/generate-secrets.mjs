import fs from "node:fs";
import crypto from "node:crypto";
const p = ".env";
fs.writeFileSync(
  p,
  fs
    .readFileSync(p, "utf8")
    .replace(
      "replace-with-at-least-32-random-characters",
      crypto.randomBytes(32).toString("hex"),
    )
    .replace(
      "replace-with-a-strong-password",
      crypto.randomBytes(24).toString("base64url"),
    ),
);
