/** Loading, empty and error feedback. Errors are announced assertively. */
export default function StatusMessage({ variant = 'info', title, children, action }) {
  const isError = variant === 'error';
  return (
    <div className={`status-message status-message--${variant}`} role={isError ? 'alert' : 'status'}>
      {title && <p className="status-message__title">{title}</p>}
      {children && <p className="status-message__text">{children}</p>}
      {action}
    </div>
  );
}
