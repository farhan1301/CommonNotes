import React, { createContext, useCallback, useContext, useId, useLayoutEffect, useRef, useState } from 'react';

const DialogContext = createContext(null);

/**
 * Promise-based prompt / confirm / choose dialogs:
 *   const { prompt, confirm, choose } = useDialog();
 *   const name = await prompt('New folder', '');           // string or null
 *   if (await confirm('Delete?', 'Details', 'Delete')) …   // boolean
 *   const id = await choose('Move to', [{ value, label }]) // value or null
 */
export const useDialog = () => useContext(DialogContext);

export function DialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const nextDialogId = useRef(0);
  const open = useCallback((spec) => new Promise((resolve) => {
    setDialog({ ...spec, id: nextDialogId.current++, resolve });
  }), []);
  const close = (value) => {
    dialog?.resolve(value);
    setDialog(null);
  };

  const api = {
    prompt: (title, value = '', action = 'Save') => open({ kind: 'prompt', title, value, action }),
    confirm: (title, body = '', action = 'OK', danger = false) => open({ kind: 'confirm', title, body, action, danger }),
    choose: (title, options) => open({ kind: 'choose', title, options }),
  };

  return (
    <DialogContext.Provider value={api}>
      {children}
      {dialog && <DialogView key={dialog.id} dialog={dialog} onClose={close} />}
    </DialogContext.Provider>
  );
}

function DialogView({ dialog, onClose }) {
  const [value, setValue] = useState(dialog.value || '');
  const modalRef = useRef(null);
  const inputRef = useRef(null);
  const titleId = useId();
  const bodyId = useId();
  const close = (result) => {
    // Close before React removes the element so the browser can restore focus.
    modalRef.current.close();
    onClose(result);
  };
  const cancel = () => close(dialog.kind === 'confirm' ? false : null);

  useLayoutEffect(() => {
    const modal = modalRef.current;
    modal.showModal();
    inputRef.current?.select();
    return () => modal.close();
  }, []);

  const submit = (e) => {
    e.preventDefault();
    if (dialog.kind === 'prompt') close(value.trim() || null);
    else close(true);
  };

  return (
    <dialog
      ref={modalRef}
      aria-labelledby={titleId}
      aria-describedby={dialog.body ? bodyId : undefined}
      onCancel={(e) => { e.preventDefault(); cancel(); }}
      onClick={(e) => { if (e.target === e.currentTarget) cancel(); }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none items-end justify-center bg-transparent p-4 text-inherit open:flex backdrop:bg-black/30 sm:items-center"
    >
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl dark:bg-neutral-900"
      >
        <h2 id={titleId} className="mb-3 text-lg font-semibold">{dialog.title}</h2>
        {dialog.body && <p id={bodyId} className="mb-4 text-sm text-stone-600 dark:text-stone-400">{dialog.body}</p>}
        {dialog.kind === 'prompt' && (
          <input
            ref={inputRef}
            aria-labelledby={titleId}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="mb-4 w-full rounded-lg border border-stone-300 bg-transparent px-3 py-2 outline-none focus:border-accent dark:border-neutral-700"
          />
        )}
        {dialog.kind === 'choose' && (
          <div className="mb-4 max-h-80 overflow-y-auto">
            {dialog.options.map((o) => (
              <button
                key={o.value ?? 'null'}
                type="button"
                onClick={() => close(o.value)}
                className="block w-full rounded-lg px-3 py-2 text-left hover:bg-stone-100 dark:hover:bg-neutral-800"
                style={{ paddingLeft: `${0.75 + (o.depth || 0) * 1}rem` }}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={cancel} className="rounded-lg px-4 py-2 text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-neutral-800">
            Cancel
          </button>
          {dialog.kind !== 'choose' && (
            <button
              type="submit"
              className={`rounded-lg px-4 py-2 font-medium text-white ${dialog.danger ? 'bg-red-600 hover:bg-red-500' : 'bg-stone-900 hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-900'}`}
            >
              {dialog.action}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
