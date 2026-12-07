import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';

/**
 * Adds a Content-Security-Policy to the production page. Not applied by the dev
 * server, whose hot reload relies on inline scripts.
 */
export function contentSecurityPolicy(apiUrl: string): Plugin {
  return {
    name: 'dealpulse-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        // Inline scripts (theme flash prevention) are allowed by hash
        const hashes = [
          ...html.matchAll(/<script>([\s\S]*?)<\/script>/g),
        ].map(([, code]) => {
          // Browsers hash the text with normalized line endings
          const normalized = code.replace(/\r\n/g, '\n');
          return `'sha256-${createHash('sha256').update(normalized).digest('base64')}'`;
        });

        const policy = [
          "default-src 'self'",
          `script-src 'self' ${hashes.join(' ')}`,
          "style-src 'self' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com",
          "img-src 'self' data: https:",
          `connect-src 'self' ${new URL(apiUrl).origin}`,
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; ');

        return [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
            injectTo: 'head-prepend',
          },
        ];
      },
    },
  };
}
