export interface ParsedLinkMetadata {
  valid: boolean;
  error?: string;
  normalizedUrl: string;
  domain: string;
  platformType: string;
  thumbnailUrl?: string;
  embedUrl?: string;
  canEmbed: boolean;
}

function extractYouTubeId(urlObj: URL): string | null {
  const host = urlObj.hostname.toLowerCase();
  if (host === 'youtu.be') {
    const id = urlObj.pathname.split('/').filter(Boolean)[0];
    return id && /^[\w-]{6,20}$/.test(id) ? id : null;
  }
  if (host.includes('youtube.com')) {
    if (urlObj.pathname.startsWith('/watch')) {
      const v = urlObj.searchParams.get('v');
      return v && /^[\w-]{6,20}$/.test(v) ? v : null;
    }
    if (urlObj.pathname.startsWith('/embed/') || urlObj.pathname.startsWith('/shorts/')) {
      const id = urlObj.pathname.split('/')[2];
      return id && /^[\w-]{6,20}$/.test(id) ? id : null;
    }
  }
  return null;
}

export function parseAndValidateExternalUrl(rawUrl: string): ParsedLinkMetadata {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      valid: false,
      error: 'Please paste a URL.',
      normalizedUrl: '',
      domain: '',
      platformType: 'External Website',
      canEmbed: false,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: 'Please enter a valid URL starting with https:// or http://.',
      normalizedUrl: '',
      domain: '',
      platformType: 'External Website',
      canEmbed: false,
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      error: 'Only http:// and https:// URLs are permitted.',
      normalizedUrl: '',
      domain: '',
      platformType: 'External Website',
      canEmbed: false,
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host === '169.254.169.254'
  ) {
    return {
      valid: false,
      error: 'Local or private network URLs are not allowed.',
      normalizedUrl: '',
      domain: '',
      platformType: 'External Website',
      canEmbed: false,
    };
  }

  const domain = host.replace(/^www\./, '');
  let platformType = 'External Website';
  let thumbnailUrl: string | undefined;
  let embedUrl: string | undefined;
  let canEmbed = false;

  const ytId = extractYouTubeId(parsed);
  if (ytId) {
    platformType = 'YouTube';
    thumbnailUrl = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
    embedUrl = `https://www.youtube-nocookie.com/embed/${ytId}`;
    canEmbed = true;
  } else if (domain.includes('docs.google.com')) {
    if (parsed.pathname.includes('/presentation/')) {
      platformType = 'Google Slides';
      const match = parsed.pathname.match(/\/presentation\/d\/([^/]+)/);
      if (match) {
        embedUrl = `https://docs.google.com/presentation/d/${match[1]}/embed?start=false&loop=false&delayms=3000`;
        canEmbed = true;
      }
    } else if (parsed.pathname.includes('/forms/')) {
      platformType = 'Google Forms';
      const match = parsed.pathname.match(/\/forms\/d\/e\/([^/]+)/) || parsed.pathname.match(/\/forms\/d\/([^/]+)/);
      if (match) {
        embedUrl = `${parsed.origin}${parsed.pathname.replace(/\/(edit|viewform).*$/, '')}/viewform?embedded=true`;
        canEmbed = true;
      }
    } else if (parsed.pathname.includes('/document/')) {
      platformType = 'Google Docs';
      const match = parsed.pathname.match(/\/document\/d\/([^/]+)/);
      if (match) {
        embedUrl = `https://docs.google.com/document/d/${match[1]}/preview`;
        canEmbed = true;
      }
    } else {
      platformType = 'Google Workspace';
    }
  } else if (domain.includes('drive.google.com')) {
    platformType = 'Google Drive';
    const fileMatch = parsed.pathname.match(/\/file\/d\/([^/]+)/);
    if (fileMatch) {
      embedUrl = `https://drive.google.com/file/d/${fileMatch[1]}/preview`;
      canEmbed = true;
    }
  } else if (domain.includes('classroom.google.com')) {
    platformType = 'Google Classroom';
  } else if (domain.includes('quizizz.com')) {
    platformType = 'Quizizz';
  } else if (domain.includes('kahoot.it') || domain.includes('kahoot.com')) {
    platformType = 'Kahoot!';
  } else if (domain.includes('wordwall.net')) {
    platformType = 'Wordwall';
    const match = parsed.pathname.match(/\/resource\/(\d+)/);
    if (match) {
      embedUrl = `https://wordwall.net/embed/${match[1]}`;
      canEmbed = true;
    }
  } else if (domain.includes('liveworksheets.com')) {
    platformType = 'Liveworksheets';
  } else if (domain.includes('learningapps.org')) {
    platformType = 'LearningApps';
    const appId = parsed.searchParams.get('id') || parsed.pathname.match(/\/(\d+)/)?.[1];
    if (appId) {
      embedUrl = `https://learningapps.org/watch?app=${appId}`;
      canEmbed = true;
    }
  } else if (domain.includes('canva.com')) {
    platformType = 'Canva';
  } else if (domain.includes('dictionary.cambridge.org')) {
    platformType = 'Cambridge Dictionary';
  } else if (domain.includes('oxfordlearnersdictionaries.com')) {
    platformType = 'Oxford Dictionary';
  } else if (domain.includes('britishcouncil.org')) {
    platformType = 'British Council';
  } else if (domain.includes('ed.ted.com')) {
    platformType = 'TED-Ed';
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    domain,
    platformType,
    thumbnailUrl,
    embedUrl,
    canEmbed,
  };
}
