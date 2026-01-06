import { defineConfig } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const configPath = path.resolve(__dirname, 'agent-config.json');

let agentConfig: { baseUrl?: string; testDir?: string; featureDir?: string } = {};
try {
  const raw = fs.readFileSync(configPath, 'utf-8');
  agentConfig = JSON.parse(raw);
} catch (e) {
  console.warn('agent-config.json not found or invalid; using defaults');
}

export default defineConfig({
  testDir: agentConfig.testDir ?? './tests',
  use: {
    baseURL: agentConfig.baseUrl ?? 'http://localhost:3000'
  },
  reporter: [['list']]
});
