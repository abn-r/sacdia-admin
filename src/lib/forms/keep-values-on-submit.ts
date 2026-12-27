import { startTransition, type FormEvent } from "react";

/**
 * React 19 resets a `<form action>` once the action finishes, even when the
 * server rejected it, wiping what was typed. Dispatching the action from
 * `onSubmit` skips that reset. Keep `action={...}` on the form too: it covers
 * submits before hydration and keeps `useFormStatus` working.
 */
export function keepValuesOnSubmit(action: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    // A previous handler (step forms) already cancelled this submit.
    if (event.defaultPrevented) return;
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget);
    if (submitter instanceof HTMLButtonElement && submitter.name) {
      formData.append(submitter.name, submitter.value);
    }
    startTransition(() => action(formData));
  };
}
