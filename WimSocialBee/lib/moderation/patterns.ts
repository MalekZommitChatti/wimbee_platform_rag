import { ModerationViolation } from './types';

interface PatternRule {
  category: string;
  name: string;
  regex: RegExp;
  severity: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;
  reason: string;
}

const PROFANITY_OFFENSIVE_PATTERNS: PatternRule[] = [
  {
    category: 'profanity_offensive',
    name: 'Explicit Profanity / Vulgar Language',
    // Matches standalone words or basic variations like f*ck, f**k, f u c k
    regex: /\b(?:f+u+c+k+|f[\*_]+c?k|f\*+k|sh+i+t+|b+i+t+c+h+|c+u+n+t+|a+s+s+h+o+l+e+|d+i+c+k+h+e+a+d+|m+o+t+h+e+r+f+u+c+k+e+r+|b+a+s+t+a+r+d+)\b/gi,
    severity: 'high',
    confidence: 0.95,
    reason: 'Detected explicit profanity or vulgar language.',
  },
  {
    category: 'hate_speech',
    name: 'Hate Slurs / Discriminatory Slurs',
    regex: /\b(?:n+i+g+g+e+r+|n+i+g+g+a+|f+a+g+g+o+t+|k+i+k+e+|c+h+i+n+k+|r+e+t+a+r+d+)\b/gi,
    severity: 'critical',
    confidence: 0.99,
    reason: 'Detected severe discriminatory slur or hate speech.',
  },
  {
    category: 'harassment_threat',
    name: 'Direct Violence / Harassment Threats',
    regex: /\b(?:i\s+will\s+kill\s+you|go\s+kill\s+yourself|hope\s+you\s+die|kys)\b/gi,
    severity: 'critical',
    confidence: 0.99,
    reason: 'Detected direct threat of violence or self-harm encouragement.',
  },
];

const SENSITIVE_PATTERNS: PatternRule[] = [
  {
    category: 'api_key_leak',
    name: 'OpenAI / Anthropic / Google Secret Key',
    regex: /(?:(?:sk-(?:proj-|live-|ant-)?[A-Za-z0-9_-]{24,})|(?:AIzaSy[A-Za-z0-9_-]{33}))/g,
    severity: 'critical',
    confidence: 0.99,
    reason: 'Detected potential AI Service / Cloud API key leak.',
  },
  {
    category: 'api_key_leak',
    name: 'AWS Access Key',
    regex: /(?:AKIA|ABIA|ACCA|ASIA)[0-9A-Z]{16}/g,
    severity: 'critical',
    confidence: 0.98,
    reason: 'Detected exposed AWS Access Key ID.',
  },
  {
    category: 'api_key_leak',
    name: 'GitHub / GitLab Personal Access Token',
    regex: /(?:ghp_[A-Za-z0-9]{36}|glpat-[A-Za-z0-9_-]{20,})/g,
    severity: 'critical',
    confidence: 0.98,
    reason: 'Detected exposed GitHub/GitLab Personal Access Token.',
  },
  {
    category: 'private_key',
    name: 'RSA/SSH/SSL Private Key',
    regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/gi,
    severity: 'critical',
    confidence: 1.0,
    reason: 'Detected exposed cryptographic Private Key.',
  },
  {
    category: 'jwt_token',
    name: 'JWT Authentication Token',
    regex: /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9-_]{10,}/g,
    severity: 'high',
    confidence: 0.95,
    reason: 'Detected exposed JWT session/auth token.',
  },
  {
    category: 'db_connection_string',
    name: 'Database Connection URI with Credentials',
    regex: /(?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql|redis):\/\/[^:\s]+:[^@\s]+@[^\s]+/gi,
    severity: 'critical',
    confidence: 0.98,
    reason: 'Detected database connection string with plaintext password credentials.',
  },
  {
    category: 'plaintext_credentials',
    name: 'Plaintext Password/Secret Assignment',
    regex: /(?:(?:password|passwd|pwd|api_secret|client_secret)\s*[:=]\s*["']([^"'\s]{6,})["'])/gi,
    severity: 'critical',
    confidence: 0.9,
    reason: 'Detected plaintext password or client secret assignment in content.',
  },
  {
    category: 'financial_data',
    name: 'Credit Card Number',
    regex: /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|6(?:011|5[0-9][0-9])[0-9]{12}|3[47][0-9]{13})\b/g,
    severity: 'critical',
    confidence: 0.9,
    reason: 'Detected potential credit card payment number.',
  },
];

const SPAM_PATTERNS: PatternRule[] = [
  {
    category: 'crypto_scam',
    name: 'Cryptocurrency Scam / Giveaway',
    regex: /(?:send\s+(?:eth|btc|usdt)|giveaway\s+(?:eth|btc|crypto)|double\s+your\s+(?:money|bitcoin)|claim\s+(?:free\s+)?airdrop)/gi,
    severity: 'high',
    confidence: 0.92,
    reason: 'Detected cryptocurrency airdrop or giveaway scam keyword pattern.',
  },
  {
    category: 'suspicious_promo',
    name: 'External Telegram / WhatsApp spam promo',
    regex: /(?:contact\s+(?:on\s+)?whatsapp\s*[:+0-9\s]{8,}|dm\s+(?:me\s+)?on\s+telegram\s*[@a-z0-9_]+|t\.me\/[a-zA-Z0-9_+]+)/gi,
    severity: 'medium',
    confidence: 0.85,
    reason: 'Detected promotional redirect to external messaging channels.',
  },
];

/**
 * Deterministically scans input text against profanity, sensitive credentials, and known spam indicators.
 */
export function scanDeterministicPatterns(text: string): ModerationViolation[] {
  if (!text || typeof text !== 'string') return [];

  const violations: ModerationViolation[] = [];

  // 1. Check Profanity & Offensive Language
  for (const rule of PROFANITY_OFFENSIVE_PATTERNS) {
    const matches = text.match(rule.regex);
    if (matches && matches.length > 0) {
      violations.push({
        category: rule.category,
        severity: rule.severity,
        confidence: rule.confidence,
        snippet: matches[0],
        reason: `${rule.reason} (Matched: "${matches[0]}")`,
        source: 'pattern_heuristic',
      });
    }
  }

  // 2. Check Sensitive Information
  for (const rule of SENSITIVE_PATTERNS) {
    const matches = text.match(rule.regex);
    if (matches && matches.length > 0) {
      const firstMatch = matches[0];
      const preview =
        firstMatch.length > 12
          ? `${firstMatch.substring(0, 4)}...${firstMatch.substring(firstMatch.length - 4)}`
          : '***';

      violations.push({
        category: rule.category,
        severity: rule.severity,
        confidence: rule.confidence,
        snippet: preview,
        reason: `${rule.reason} (Rule: ${rule.name})`,
        source: 'pattern_heuristic',
      });
    }
  }

  // 3. Check Spam Patterns
  for (const rule of SPAM_PATTERNS) {
    const matches = text.match(rule.regex);
    if (matches && matches.length > 0) {
      violations.push({
        category: rule.category,
        severity: rule.severity,
        confidence: rule.confidence,
        snippet: matches[0].substring(0, 30),
        reason: `${rule.reason} (Rule: ${rule.name})`,
        source: 'pattern_heuristic',
      });
    }
  }

  // 4. Check for excessive URL density
  const urlMatches = text.match(/https?:\/\/[^\s]+/gi);
  if (urlMatches && urlMatches.length >= 4) {
    violations.push({
      category: 'excessive_links',
      severity: 'medium',
      confidence: 0.88,
      snippet: `${urlMatches.length} links found`,
      reason: `Content contains excessive external URLs (${urlMatches.length} links).`,
      source: 'pattern_heuristic',
    });
  }

  return violations;
}
