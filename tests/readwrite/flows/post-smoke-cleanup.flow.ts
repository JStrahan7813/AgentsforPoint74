import { signOutReadWriteAndCloseHost } from "./signout-helper.flow";

type HostApp = "word" | "chrome" | "edge";

export async function cleanupAfterSmoke(hostApp: HostApp): Promise<void> {
  await signOutReadWriteAndCloseHost(hostApp);
}
