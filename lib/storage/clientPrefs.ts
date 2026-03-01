export interface ProviderCredentials {
  apiKey: string;
  baseUrl?: string;
  enabled: boolean;
}

export interface ClientPreferences {
  google: ProviderCredentials;
  anthropic: ProviderCredentials;
  openai: ProviderCredentials;
  openrouter: ProviderCredentials;
}

const DEFAULT_PREFS: ClientPreferences = {
  google: { apiKey: '', enabled: false },
  anthropic: { apiKey: '', enabled: false },
  openai: { apiKey: '', enabled: false },
  openrouter: { apiKey: '', enabled: false },
};

const STORAGE_KEY = 'psd_adapter_api_keys';

export function getClientPrefs(): ClientPreferences {
  if (typeof window === 'undefined') {
    return DEFAULT_PREFS;
  }
  
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return DEFAULT_PREFS;
    
    const parsed = JSON.parse(data);
    return {
      google: { ...DEFAULT_PREFS.google, ...parsed.google },
      anthropic: { ...DEFAULT_PREFS.anthropic, ...parsed.anthropic },
      openai: { ...DEFAULT_PREFS.openai, ...parsed.openai },
      openrouter: { ...DEFAULT_PREFS.openrouter, ...parsed.openrouter },
    };
  } catch (error) {
    console.error('Error loading client credentials from localStorage:', error);
    return DEFAULT_PREFS;
  }
}

export function saveClientPrefs(prefs: ClientPreferences): void {
  if (typeof window === 'undefined') return;
  
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch (error) {
    console.error('Error saving client credentials to localStorage:', error);
  }
}

export function getActiveCredentialsHeader(): string {
  const prefs = getClientPrefs();
  const headers: Record<string, string> = {};
  
  if (prefs.google.enabled && prefs.google.apiKey) {
    headers['x-google-key'] = prefs.google.apiKey;
    if (prefs.google.baseUrl) headers['x-google-base'] = prefs.google.baseUrl;
  }
  
  if (prefs.anthropic.enabled && prefs.anthropic.apiKey) {
    headers['x-anthropic-key'] = prefs.anthropic.apiKey;
    if (prefs.anthropic.baseUrl) headers['x-anthropic-base'] = prefs.anthropic.baseUrl;
  }
  
  if (prefs.openai.enabled && prefs.openai.apiKey) {
    headers['x-openai-key'] = prefs.openai.apiKey;
    if (prefs.openai.baseUrl) headers['x-openai-base'] = prefs.openai.baseUrl;
  }
  
  if (prefs.openrouter.enabled && prefs.openrouter.apiKey) {
    headers['x-openrouter-key'] = prefs.openrouter.apiKey;
    if (prefs.openrouter.baseUrl) headers['x-openrouter-base'] = prefs.openrouter.baseUrl;
  }
  
  return JSON.stringify(headers);
}
