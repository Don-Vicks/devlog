import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';
import { RepoConfig, Visibility } from '../types';

const VISIBILITIES: Visibility[] = ['public', 'private', 'client'];

const DEFAULTS: RepoConfig = {
  project_name: null,
  // Private unless the repo says otherwise: a missing file must never send code to the cloud.
  visibility: 'private',
  project_tag: null,
  voice_profile: 'default',
  platforms: ['x'],
};

export function loadRepoConfig(repoPath: string): RepoConfig {
  const configPath = path.join(repoPath, '.devlog.yml');
  if (!fs.existsSync(configPath)) return { ...DEFAULTS };

  let parsed: Partial<RepoConfig>;
  try {
    parsed = (yaml.load(fs.readFileSync(configPath, 'utf8')) as Partial<RepoConfig>) || {};
  } catch (err) {
    throw new Error(`Could not read ${configPath}: ${(err as Error).message}`);
  }

  const config = { ...DEFAULTS, ...parsed };
  config.visibility = String(config.visibility).trim().toLowerCase() as Visibility;
  if (!VISIBILITIES.includes(config.visibility)) {
    throw new Error(`${configPath}: visibility must be public, private or client, not "${config.visibility}"`);
  }
  return config;
}

/**
 * Writes/overwrites a repo's .devlog.yml. Used by the dashboard's "add repo"
 * and "edit repo settings" flows so Victor never has to hand-edit YAML.
 */
export function writeRepoConfig(repoPath: string, config: Partial<RepoConfig>): void {
  const configPath = path.join(repoPath, '.devlog.yml');
  const merged: RepoConfig = { ...loadRepoConfig(repoPath), ...config };
  const yamlStr = yaml.dump(merged, { lineWidth: -1 });
  fs.writeFileSync(configPath, yamlStr, 'utf8');
}

export { DEFAULTS };
