// Sets the single owner password: writes OWNER_PASSWORD_HASH (scrypt) and SESSION_SECRET into .env.
// Usage:  npm run set-password            (prompts, input hidden)
//         npm run set-password -- --random (generates one and prints it once)
import { randomBytes, scryptSync } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";

const envPath = new URL("../.env", import.meta.url);

async function ask(q) {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  rl._writeToOutput = (s) => rl.output.write(s.includes(q) ? s : "*");
  const a = await new Promise((r) => rl.question(q, r));
  rl.close();
  process.stdout.write("\n");
  return a;
}

let password;
if (process.argv.includes("--random")) {
  password = randomBytes(15).toString("base64url");
  console.log(`Generated password (shown once, save it in your password manager): ${password}`);
} else {
  password = await ask("New password (min 12 chars): ");
  if (password.length < 12) {
    console.error("Too short.");
    process.exit(1);
  }
  if ((await ask("Repeat password: ")) !== password) {
    console.error("Passwords don't match.");
    process.exit(1);
  }
}

const salt = randomBytes(16);
const hash = scryptSync(password.normalize("NFKC"), salt, 32, { N: 16384, r: 8, p: 1 });
const line = `OWNER_PASSWORD_HASH="scrypt:${salt.toString("hex")}:${hash.toString("hex")}"`;

let env = existsSync(envPath) ? readFileSync(envPath, "utf8") : "";
const set = (key, value) => {
  const re = new RegExp(`^${key}=.*$`, "m");
  env = re.test(env) ? env.replace(re, value) : `${env.trimEnd()}\n${value}\n`;
};
set("OWNER_PASSWORD_HASH", line);
if (!/^SESSION_SECRET=".{32,}"$/m.test(env)) set("SESSION_SECRET", `SESSION_SECRET="${randomBytes(32).toString("base64url")}"`);
writeFileSync(envPath, env);
console.log("Saved to .env. Restart the app (or `docker compose up -d`) to apply. All browsers are logged out.");
