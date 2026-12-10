'use client';

// A form that asks for confirmation before submitting. Use it for every delete.
export default function ConfirmForm({ action, message, className, children }) {
  return (
    <form
      action={action}
      className={className}
      onSubmit={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </form>
  );
}
