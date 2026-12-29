import { defineConfig } from 'tsup';
import pkg from './package.json' with { type: 'json' };

const generatedAtIST = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'medium',
  timeStyle: 'long',
}).format(new Date());

const bannerText = `/**
 * ${pkg.name} v${pkg.version}
 * ${pkg.displayName || pkg.name}
 *
 * Description: ${pkg.description}
 * Author: ${pkg.author?.name || 'Unknown'} <${pkg.author?.email || 'Unknown'}>
 * Homepage: ${pkg.homepage || 'Unknown'}
 * License: ${pkg.license || 'MIT'}
 * Generated on ${generatedAtIST}
 */`;

export default defineConfig({
  entry: { index: 'src/index.ts' },
  outDir: 'dist',
  tsconfig: 'tsconfig.json',
  format: ['cjs'],
  target: 'node24',
  platform: 'node',
  bundle: true,
  noExternal: [/.*/],
  sourcemap: true,
  clean: true,
  minify: false,
  dts: false,
  outExtension: () => ({ js: '.js' }),
  banner: {
    js: bannerText,
  },
});
