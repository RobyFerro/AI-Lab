// Types for the AI Lab extension API (require('ailab')). Experimental: it may change between minor versions
// until 1.0. Modelled on a small subset of the VS Code API, with the same names where they overlap.

declare module 'ailab' {
  /** The AI Lab version the extension is running in. */
  export const version: string;

  export interface DisposableLike { dispose(): unknown }

  /** Something to clean up once: push it to context.subscriptions and AI Lab disposes it on deactivation. */
  export class Disposable implements DisposableLike {
    constructor(callOnDispose: () => unknown);
    static from(...disposables: DisposableLike[]): Disposable;
    dispose(): unknown;
  }

  export const StatusBarAlignment: { readonly Left: 1; readonly Right: 2 };
  export type StatusBarAlignment = 1 | 2;

  export interface StatusBarItem extends DisposableLike {
    readonly id: string;
    readonly alignment: StatusBarAlignment;
    /** Higher shows further left. */
    readonly priority: number;
    text: string;
    tooltip: string;
    /** The command run on click (an id, or { command }). */
    command: string | { command: string } | undefined;
    show(): void;
    hide(): void;
  }

  export interface MessageItem { title: string }
  export interface QuickPickItem { label: string; description?: string; detail?: string }
  export interface QuickPickOptions { placeHolder?: string; title?: string }

  export namespace commands {
    /** Registers a command. Commands listed in package.json (contributes.commands) also appear in the palette. */
    function registerCommand(command: string, callback: (...args: any[]) => unknown, thisArg?: unknown): Disposable;
    /** Runs a command of any running extension, activating the extension that declares it if needed. */
    function executeCommand<T = unknown>(command: string, ...rest: unknown[]): Promise<T>;
    function getCommands(): Promise<string[]>;
  }

  export namespace window {
    function createStatusBarItem(alignment?: StatusBarAlignment, priority?: number): StatusBarItem;
    /** Shows a message with up to five buttons; resolves to the chosen one, or undefined if closed. */
    function showInformationMessage<T extends string | MessageItem>(message: string, ...items: T[]): Promise<T | undefined>;
    function showWarningMessage<T extends string | MessageItem>(message: string, ...items: T[]): Promise<T | undefined>;
    function showErrorMessage<T extends string | MessageItem>(message: string, ...items: T[]): Promise<T | undefined>;
    /** Lets the user pick one item from a filterable list; resolves to the item, or undefined if closed. */
    function showQuickPick<T extends string | QuickPickItem>(items: readonly T[] | Promise<readonly T[]>, options?: QuickPickOptions): Promise<T | undefined>;
  }

  /** Key-value data kept across restarts, as JSON, in the extension's own folder. */
  export interface Memento {
    get<T>(key: string): T | undefined;
    get<T>(key: string, defaultValue: T): T;
    keys(): readonly string[];
    update(key: string, value: unknown): Promise<void>;
  }

  export interface ExtensionContext {
    readonly subscriptions: DisposableLike[];
    readonly extension: { readonly id: string; readonly version: string };
    readonly extensionPath: string;
    readonly globalStoragePath: string;
    readonly globalState: Memento;
    /** Writes to the extension's log in Settings › Extensions (console.log goes there too). */
    readonly log: { info(...args: unknown[]): void; warn(...args: unknown[]): void; error(...args: unknown[]): void };
  }
}
