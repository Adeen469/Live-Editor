import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import jsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';
import cssWorker from 'monaco-editor/esm/vs/language/css/css.worker?worker';
import htmlWorker from 'monaco-editor/esm/vs/language/html/html.worker?worker';
import tsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';
import { loader } from '@monaco-editor/react';

self.MonacoEnvironment = {
  getWorker(_, label) {
    if (label === 'json') return new jsonWorker();
    if (label === 'css' || label === 'scss' || label === 'less') return new cssWorker();
    if (label === 'html' || label === 'handlebars' || label === 'razor') return new htmlWorker();
    if (label === 'typescript' || label === 'javascript') return new tsWorker();
    return new editorWorker();
  },
};

loader.config({ monaco });

// Learn-Python theme: pure black background, neutral grays, white accent.
monaco.editor.defineTheme('lp-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '737373', fontStyle: 'italic' },
    { token: 'keyword', foreground: 'ffffff' },
    { token: 'string', foreground: 'a3a3a3' },
    { token: 'number', foreground: 'd4d4d4' },
    { token: 'type', foreground: 'e5e5e5' },
    { token: 'identifier', foreground: 'f5f5f5' },
  ],
  colors: {
    'editor.background': '#000000',
    'editor.foreground': '#ffffff',
    'editorLineNumber.foreground': '#525252',
    'editorLineNumber.activeForeground': '#ffffff',
    'editorCursor.foreground': '#ffffff',
    'editor.selectionBackground': '#404040',
    'editor.inactiveSelectionBackground': '#262626',
    'editor.lineHighlightBackground': '#0a0a0a',
    'editorIndentGuide.background1': '#262626',
    'editorIndentGuide.activeBackground1': '#404040',
    'editorWidget.background': '#0a0a0a',
    'editorWidget.border': '#262626',
    'editorSuggestWidget.background': '#0a0a0a',
    'editorSuggestWidget.border': '#262626',
    'editorSuggestWidget.selectedBackground': '#262626',
    'editorHoverWidget.background': '#0a0a0a',
    'editorHoverWidget.border': '#262626',
    'minimap.background': '#000000',
    'scrollbarSlider.background': '#26262699',
    'scrollbarSlider.hoverBackground': '#40404099',
    'scrollbarSlider.activeBackground': '#52525299',
  },
});
