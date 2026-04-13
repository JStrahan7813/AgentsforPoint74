import { execFile } from "node:child_process";
import { access } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { rwUsers } from "../data/users";

const thisDir = dirname(fileURLToPath(import.meta.url));
const defaultRwSignInScriptPath = resolve(thisDir, "../../../../scripts/rw_signin_flow_20260327.ps1");

function runPowerShellScript(scriptPath: string): Promise<void> {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = execFile(
      "powershell",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath],
      {
        env: {
          ...process.env,
          RW_WORKPLACE_EMAIL: rwUsers.workplaceEmail,
          RW_WORKPLACE_CONFIRM_EMAIL: rwUsers.workplaceConfirmEmail,
          RW_WORKPLACE_PRODUCT_CODE: rwUsers.workplaceProductCode,
        },
      },
      (error, _stdout, _stderr) => {
        if (error) {
          rejectPromise(new Error(`Read&Write bootstrap failed: ${error.message}`));
          return;
        }

        resolvePromise();
      }
    );

    child.stdout?.pipe(process.stdout);
    child.stderr?.pipe(process.stderr);
  });
}

export async function bootstrapReadWriteAndSignIn(): Promise<void> {
  await access(defaultRwSignInScriptPath);
  await runPowerShellScript(defaultRwSignInScriptPath);
}
