interface ExtensionSender {
  id?: string;
  url?: string;
  frameId?: number;
}
interface ContentScript {
  id: string;
  js: string[];
  matches: string[];
  allFrames: boolean;
  runAt: "document_start";
  world: "MAIN";
}
declare const chrome: {
  runtime: {
    id: string;
    getManifest(): {
      version: string;
    };
    sendMessage(message: unknown): Promise<unknown>;
    onMessage: {
      addListener(listener: (message: unknown, sender: ExtensionSender, reply: (response: unknown) => void) => boolean | void): void;
    };
  };
  storage: {
    local: {
      get(key: string): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
    };
  };
  scripting: {
    getRegisteredContentScripts(filter: {
      ids: string[];
    }): Promise<{
      id: string;
    }[]>;
    registerContentScripts(scripts: ContentScript[]): Promise<void>;
    unregisterContentScripts(filter: {
      ids: string[];
    }): Promise<void>;
  };
};
