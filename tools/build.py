#!/usr/bin/env python3
"""把 ES Modules 合并为单个 HTML（dist/orbita.html），可直接双击打开、离线运行。
做法：按依赖顺序拼接各模块，去掉 import / export 关键字，放进同一个严格模式作用域。
所有模块的顶层名称互不重复（重复会在语法检查时报错）。"""
import re, pathlib, subprocess, sys, os
ROOT = pathlib.Path(__file__).resolve().parent.parent
ORDER = ['config', 'core', 'metrics', 'audio', 'ai/director', 'ai/monetizer', 'ai/writer', 'ghost', 'game', 'render', 'ui', 'main']

def strip(src):
    src = re.sub(r'^import\s+[^;]*?;\s*$', '', src, flags=re.M | re.S)
    src = re.sub(r'^export\s*\{[^}]*\};?\s*$', '', src, flags=re.M)
    src = re.sub(r'^export\s+(?=(const|let|function|async|class)\b)', '', src, flags=re.M)
    return src

parts = []
for m in ORDER:
    code = strip((ROOT / 'src' / f'{m}.js').read_text(encoding='utf-8'))
    parts.append(f'// ---- src/{m}.js ----\n{code}')
js = '"use strict";\n{\n' + '\n'.join(parts) + '\n}\n'
if re.search(r'^\s*(import|export)\b', js, re.M):
    sys.exit('仍有未处理的 import/export')
tmp = ROOT / 'dist' / '_check.js'; tmp.parent.mkdir(exist_ok=True); tmp.write_text(js, encoding='utf-8')
r = subprocess.run(['node', '--check', str(tmp)], capture_output=True, text=True); tmp.unlink()
if r.returncode: sys.exit('语法检查失败：\n' + r.stderr)

html = (ROOT / 'index.html').read_text(encoding='utf-8')
css = (ROOT / 'css' / 'style.css').read_text(encoding='utf-8')
html = html.replace('<link rel="stylesheet" href="css/style.css">', f'<style>\n{css}</style>')
html = html.replace('<script type="module" src="src/main.js"></script>', '<script>\n' + js.replace('</script', '<\\/script') + '</script>')
author = os.environ.get('AUTHOR')  # 打包时覆盖菜单里的作者署名
if author: html = html.replace('作者 Youyang Shang', '作者 ' + author)
out = ROOT / 'dist' / 'orbita.html'; out.write_text(html, encoding='utf-8')
print(f'已生成 {out.relative_to(ROOT)}（{out.stat().st_size / 1024:.0f} KB）')
