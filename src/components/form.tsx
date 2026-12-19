"use client";

import { createContext, useContext, useRef, useState, useTransition, type ReactNode } from "react";

export type FormState = { error?: string; ok?: string } | undefined | void;

const PendingCtx = createContext(false);

/**
 * Form that calls a server action without clearing user input on validation errors.
 * Shows inline error / success messages and a pending state for <Submit>.
 */
export function Form({
  action,
  children,
  className = "space-y-4",
  resetOnSuccess = false,
}: {
  action: (fd: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, setState] = useState<FormState>();
  const [pending, start] = useTransition();
  const ref = useRef<HTMLFormElement>(null);
  return (
    <PendingCtx.Provider value={pending}>
      <form
        ref={ref}
        className={className}
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setState(undefined);
          start(async () => {
            try {
              const r = await action(fd);
              setState(r);
              if (r && r.ok && resetOnSuccess) ref.current?.reset();
            } catch (err) {
              // redirect() throws a control-flow error that Next handles; anything else is surfaced.
              const msg = err instanceof Error ? err.message : "";
              if (!/NEXT_REDIRECT/.test(msg) && !(err as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) {
                setState({ error: "Something went wrong. Please try again." });
              } else throw err;
            }
          });
        }}
      >
        {state?.error && <div className="alert-error" role="alert">{state.error}</div>}
        {state?.ok && <div className="alert-ok" role="status">{state.ok}</div>}
        {children}
      </form>
    </PendingCtx.Provider>
  );
}

export function Submit({ children, className = "btn btn-primary" }: { children: ReactNode; className?: string }) {
  const pending = useContext(PendingCtx);
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending && <span className="spinner" />}
      {children}
    </button>
  );
}

/** Button for plain server-component forms that asks for confirmation first. */
export function ConfirmButton({ children, message, className = "btn btn-danger btn-sm" }: { children: ReactNode; message: string; className?: string }) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
