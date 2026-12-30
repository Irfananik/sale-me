'use client';

import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ChevronDown,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from 'react';
import { countNewsHtmlWords, sanitizeNewsHtml } from '@/lib/sanitizeNewsHtml';

const COLOR_SWATCHES = [
  { label: 'Default slate', value: '#334155' },
  { label: 'Indigo', value: '#4F46E5' },
  { label: 'Emerald', value: '#059669' },
  { label: 'Amber', value: '#D97706' },
  { label: 'Rose', value: '#E11D48' },
] as const;

const FONT_SIZES = {
  small: '2',
  normal: '3',
  large: '5',
} as const;

type ToolbarAlignment = 'left' | 'center' | 'right' | 'justify';
type ToolbarSize = 'small' | 'normal' | 'large' | 'heading';

interface ToolbarFormattingState {
  isBold: boolean;
  isItalic: boolean;
  isUnderline: boolean;
  isUnorderedList: boolean;
  isOrderedList: boolean;
  alignment: ToolbarAlignment;
  activeColor: string | null;
  activeSize: ToolbarSize;
}

const INITIAL_FORMATTING_STATE: ToolbarFormattingState = {
  isBold: false,
  isItalic: false,
  isUnderline: false,
  isUnorderedList: false,
  isOrderedList: false,
  alignment: 'left',
  activeColor: null,
  activeSize: 'normal',
};

function normalizeCssColor(value: string): string | null {
  const match = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i.exec(
    value
  );
  if (match) {
    return `#${match
      .slice(1, 4)
      .map((channel) => Number(channel).toString(16).padStart(2, '0'))
      .join('')}`.toUpperCase();
  }
  return /^#[\da-f]{3,8}$/i.test(value) ? value.toUpperCase() : null;
}

function getToolbarButtonClass(isActive: boolean): string {
  return isActive
    ? 'border-indigo-300 bg-indigo-100 text-indigo-700'
    : 'border-transparent text-slate-600 hover:bg-slate-100';
}

function createPlainTextFragment(value: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const lines = value.replace(/\r\n?/g, '\n').split('\n');
  lines.forEach((line, index) => {
    fragment.append(document.createTextNode(line));
    if (index < lines.length - 1) {
      fragment.append(document.createElement('br'));
    }
  });
  return fragment;
}

function createPlainParagraphFragment(value: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const lines = value.replace(/\r\n?/g, '\n').split('\n');
  lines.forEach((line) => {
    const paragraph = document.createElement('p');
    paragraph.textContent = line;
    fragment.append(paragraph);
  });
  return fragment;
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder = 'Write your announcement...',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const savedSelectionRef = useRef<Range | null>(null);
  const [isSizeMenuOpen, setIsSizeMenuOpen] = useState(false);
  const [formatting, setFormatting] =
    useState<ToolbarFormattingState>(INITIAL_FORMATTING_STATE);
  const safeValue = sanitizeNewsHtml(value);
  const wordCount = countNewsHtmlWords(safeValue);

  const syncToolbarState = useCallback(() => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    const anchorNode = selection?.anchorNode;
    if (!editor || !anchorNode || !editor.contains(anchorNode)) return;

    const anchorElement =
      anchorNode instanceof Element ? anchorNode : anchorNode.parentElement;
    if (!anchorElement) return;

    const block =
      anchorElement.closest('p, div, h3, h4, li') || editor;
    const alignmentValue = window.getComputedStyle(block).textAlign;
    const alignment: ToolbarAlignment =
      alignmentValue === 'center' ||
      alignmentValue === 'right' ||
      alignmentValue === 'justify'
        ? alignmentValue
        : 'left';
    const blockTag = block.tagName.toLowerCase();
    const computedSize = Number.parseFloat(
      window.getComputedStyle(anchorElement).fontSize
    );
    const activeSize: ToolbarSize =
      blockTag === 'h3' || blockTag === 'h4'
        ? 'heading'
        : computedSize <= 12
          ? 'small'
          : computedSize >= 17
            ? 'large'
            : 'normal';

    setFormatting({
      isBold: document.queryCommandState('bold'),
      isItalic: document.queryCommandState('italic'),
      isUnderline: document.queryCommandState('underline'),
      isUnorderedList: document.queryCommandState('insertUnorderedList'),
      isOrderedList: document.queryCommandState('insertOrderedList'),
      alignment,
      activeColor: normalizeCssColor(
        window.getComputedStyle(anchorElement).color
      ),
      activeSize,
    });
  }, []);

  useEffect(() => {
    const editor = editorRef.current;
    if (
      editor &&
      document.activeElement !== editor &&
      editor.innerHTML !== safeValue
    ) {
      editor.innerHTML = safeValue;
    }
  }, [safeValue]);

  const rememberSelection = useCallback(() => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (
      editor &&
      selection?.rangeCount &&
      editor.contains(selection.getRangeAt(0).commonAncestorContainer)
    ) {
      savedSelectionRef.current = selection.getRangeAt(0).cloneRange();
    } else {
      savedSelectionRef.current = null;
    }
    syncToolbarState();
  }, [syncToolbarState]);

  useEffect(() => {
    document.addEventListener('selectionchange', rememberSelection);
    return () =>
      document.removeEventListener('selectionchange', rememberSelection);
  }, [rememberSelection]);

  const restoreSelection = () => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    const savedSelection = savedSelectionRef.current;
    if (
      selection &&
      savedSelection &&
      editor.contains(savedSelection.commonAncestorContainer)
    ) {
      selection.removeAllRanges();
      selection.addRange(savedSelection);
    }
  };

  const runCommand = (command: string, commandValue?: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    restoreSelection();
    document.execCommand('styleWithCSS', false, 'true');
    document.execCommand(command, false, commandValue);
    onChange(sanitizeNewsHtml(editor.innerHTML));
    rememberSelection();
  };

  const clearFormatting = () => {
    const editor = editorRef.current;
    if (!editor) return;
    restoreSelection();

    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const hasEditorSelection =
      range !== null &&
      !range.collapsed &&
      editor.contains(range.commonAncestorContainer);

    if (hasEditorSelection && range && selection) {
      const startElement =
        range.startContainer instanceof Element
          ? range.startContainer
          : range.startContainer.parentElement;
      const containingList = startElement?.closest('ul, ol');
      if (
        containingList instanceof HTMLElement &&
        editor.contains(containingList)
      ) {
        const listText = containingList.innerText || containingList.textContent || '';
        const paragraphs = createPlainParagraphFragment(listText);
        const lastParagraph = paragraphs.lastChild;
        containingList.replaceWith(paragraphs);
        selection.removeAllRanges();
        if (lastParagraph) {
          const nextRange = document.createRange();
          nextRange.setStartAfter(lastParagraph);
          nextRange.collapse(true);
          selection.addRange(nextRange);
        }
        onChange(sanitizeNewsHtml(editor.innerHTML));
        setFormatting(INITIAL_FORMATTING_STATE);
        rememberSelection();
        return;
      }

      const startBlock = startElement?.closest('p, h3, h4, li');
      const endNode =
        range.endContainer instanceof Element
          ? range.endContainer
          : range.endContainer.parentElement;
      const endBlock = endNode?.closest('p, h3, h4, li');
      const temporaryContainer = document.createElement('div');
      temporaryContainer.append(range.extractContents());
      const selectedText =
        temporaryContainer.innerText || temporaryContainer.textContent || '';
      const replacement = createPlainTextFragment(selectedText);
      const firstNode = replacement.firstChild;
      const finalNode = replacement.lastChild;
      range.insertNode(replacement);
      selection.removeAllRanges();
      if (firstNode && finalNode) {
        const selectedRange = document.createRange();
        selectedRange.setStartBefore(firstNode);
        selectedRange.setEndAfter(finalNode);
        selection.addRange(selectedRange);
        document.execCommand('removeFormat', false);
      }
      for (const block of new Set([startBlock, endBlock])) {
        if (!(block instanceof HTMLElement) || block === editor) continue;
        block.removeAttribute('align');
        block.style.removeProperty('text-align');
        if (block.tagName.toLowerCase() === 'h3' || block.tagName.toLowerCase() === 'h4') {
          const paragraph = document.createElement('p');
          while (block.firstChild) paragraph.append(block.firstChild);
          block.replaceWith(paragraph);
        }
      }
      if (selection.rangeCount > 0) {
        selection.collapseToEnd();
      } else {
        const nextRange = document.createRange();
        nextRange.setStart(range.startContainer, range.startOffset);
        nextRange.collapse(true);
        selection.addRange(nextRange);
      }
    } else {
      editor.replaceChildren(
        createPlainParagraphFragment(editor.innerText || editor.textContent || '')
      );
      editor.removeAttribute('style');
      editor.removeAttribute('align');
      const nextRange = document.createRange();
      nextRange.selectNodeContents(editor);
      nextRange.collapse(false);
      selection?.removeAllRanges();
      selection?.addRange(nextRange);
    }

    onChange(sanitizeNewsHtml(editor.innerHTML));
    rememberSelection();
  };

  const preventToolbarFocus = (event: MouseEvent<HTMLButtonElement>) => {
    rememberSelection();
    event.preventDefault();
  };

  const handleInput = (event: FormEvent<HTMLDivElement>) => {
    onChange(sanitizeNewsHtml(event.currentTarget.innerHTML));
    rememberSelection();
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault();
    const text = event.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
    const editor = editorRef.current;
    if (editor) {
      onChange(sanitizeNewsHtml(editor.innerHTML));
      rememberSelection();
    }
  };

  const formatSize = (size: 'small' | 'normal' | 'large' | 'heading') => {
    if (size === 'heading') {
      runCommand('formatBlock', 'h3');
      return;
    }
    runCommand('fontSize', FONT_SIZES[size]);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100">
      <div
        role="toolbar"
        aria-label="Text formatting"
        className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 p-2"
      >
        <button
          type="button"
          aria-label="Bold"
          title="Bold"
          aria-pressed={formatting.isBold}
          onMouseDown={preventToolbarFocus}
          onClick={() => runCommand('bold')}
          className={`rounded-md border px-2 py-1 text-sm font-bold ${getToolbarButtonClass(formatting.isBold)}`}
        >
          B
        </button>
        <button
          type="button"
          aria-label="Italic"
          title="Italic"
          aria-pressed={formatting.isItalic}
          onMouseDown={preventToolbarFocus}
          onClick={() => runCommand('italic')}
          className={`rounded-md border px-2 py-1 text-sm italic ${getToolbarButtonClass(formatting.isItalic)}`}
        >
          I
        </button>
        <button
          type="button"
          aria-label="Underline"
          title="Underline"
          aria-pressed={formatting.isUnderline}
          onMouseDown={preventToolbarFocus}
          onClick={() => runCommand('underline')}
          className={`rounded-md border px-2 py-1 text-sm underline ${getToolbarButtonClass(formatting.isUnderline)}`}
        >
          U
        </button>
        <div className="relative">
          <button
            type="button"
            aria-label="Text size"
            aria-haspopup="menu"
            aria-expanded={isSizeMenuOpen}
            aria-pressed={formatting.activeSize !== 'normal'}
            onMouseDown={preventToolbarFocus}
            onClick={() => setIsSizeMenuOpen((open) => !open)}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs outline-none focus:border-indigo-400 ${getToolbarButtonClass(formatting.activeSize !== 'normal')}`}
          >
            {formatting.activeSize === 'heading'
              ? 'Heading'
              : formatting.activeSize.charAt(0).toUpperCase() +
                formatting.activeSize.slice(1)}
            <ChevronDown className="h-3 w-3" />
          </button>
          {isSizeMenuOpen && (
            <div
              role="menu"
              aria-label="Text size options"
              className="absolute top-full left-0 z-10 mt-1 min-w-28 overflow-hidden rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
            >
              {(
                [
                  ['small', 'Small'],
                  ['normal', 'Normal'],
                  ['large', 'Large'],
                  ['heading', 'Heading'],
                ] as const
              ).map(([size, label]) => (
                <button
                  key={size}
                  type="button"
                  role="menuitem"
                  onMouseDown={preventToolbarFocus}
                  onClick={() => {
                    formatSize(size);
                    setIsSizeMenuOpen(false);
                  }}
                  className={`block w-full rounded-md px-2 py-1.5 text-left text-xs ${
                    formatting.activeSize === size
                      ? 'bg-indigo-100 font-semibold text-indigo-700'
                      : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden="true" />
        {COLOR_SWATCHES.map((swatch) => (
          <button
            key={swatch.value}
            type="button"
            aria-label={`Text color: ${swatch.label}`}
            title={swatch.label}
            aria-pressed={formatting.activeColor === swatch.value.toUpperCase()}
            onMouseDown={preventToolbarFocus}
            onClick={() => runCommand('foreColor', swatch.value)}
            className={`h-6 w-6 rounded-full border border-slate-300 p-0.5 ${
              formatting.activeColor === swatch.value.toUpperCase()
                ? 'ring-2 ring-offset-1 ring-indigo-500'
                : 'hover:ring-2 hover:ring-indigo-200'
            }`}
          >
            <span
              className="block h-full w-full rounded-full"
              style={{ backgroundColor: swatch.value }}
            />
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden="true" />
        <button
          type="button"
          aria-label="Bulleted list"
          title="Bulleted list"
          aria-pressed={formatting.isUnorderedList}
          onMouseDown={preventToolbarFocus}
          onClick={() => runCommand('insertUnorderedList')}
          className={`rounded-md border px-2 py-1 text-xs font-semibold ${getToolbarButtonClass(formatting.isUnorderedList)}`}
        >
          • List
        </button>
        <button
          type="button"
          aria-label="Numbered list"
          title="Numbered list"
          aria-pressed={formatting.isOrderedList}
          onMouseDown={preventToolbarFocus}
          onClick={() => runCommand('insertOrderedList')}
          className={`rounded-md border px-2 py-1 text-xs font-semibold ${getToolbarButtonClass(formatting.isOrderedList)}`}
        >
          1. List
        </button>
        <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden="true" />
        {(
          [
            ['left', 'Align left', AlignLeft, 'justifyLeft'],
            ['center', 'Align center', AlignCenter, 'justifyCenter'],
            ['right', 'Align right', AlignRight, 'justifyRight'],
            ['justify', 'Justify text', AlignJustify, 'justifyFull'],
          ] as const
        ).map(([alignment, label, Icon, command]) => (
          <button
            key={alignment}
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={formatting.alignment === alignment}
            onMouseDown={preventToolbarFocus}
            onClick={() => runCommand(command)}
            className={`rounded-md border p-1.5 ${getToolbarButtonClass(
              formatting.alignment === alignment
            )}`}
          >
            <Icon className="h-4 w-4" />
          </button>
        ))}
        <button
          type="button"
          aria-label="Clear formatting"
          title="Clear formatting"
          onMouseDown={preventToolbarFocus}
          onClick={clearFormatting}
          className="ml-auto rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900"
        >
          Clear
        </button>
      </div>

      <div className="relative">
        {wordCount === 0 && (
          <span className="pointer-events-none absolute top-3 left-3.5 text-sm text-slate-400">
            {placeholder}
          </span>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-label="Post body"
          aria-multiline="true"
          onInput={handleInput}
          onMouseUp={rememberSelection}
          onKeyUp={rememberSelection}
          onPaste={handlePaste}
          onDrop={(event) => event.preventDefault()}
          className="min-h-32 w-full px-3.5 py-3 text-sm leading-relaxed text-slate-700 outline-none [&_h3]:my-2 [&_h3]:text-lg [&_h3]:font-bold [&_h4]:my-2 [&_h4]:text-base [&_h4]:font-semibold [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
        />
      </div>

      <div className="border-t border-slate-100 px-3.5 py-2 text-right">
        <span
          className={`text-xs ${
            wordCount > 500 ? 'font-semibold text-rose-600' : 'text-slate-500'
          }`}
        >
          {wordCount} / 500 words
        </span>
      </div>
    </div>
  );
}
