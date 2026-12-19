import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

type BaseProps = {
  label?: string;
  hint?: string;
  error?: string;
  icon?: ReactNode;
  className?: string;
};

type InputProps = BaseProps & {
  as?: "input";
} & InputHTMLAttributes<HTMLInputElement>;

type TextareaProps = BaseProps & {
  as: "textarea";
} & TextareaHTMLAttributes<HTMLTextAreaElement>;

type SelectProps = BaseProps & {
  as: "select";
  children: ReactNode;
} & SelectHTMLAttributes<HTMLSelectElement>;

type Props = InputProps | TextareaProps | SelectProps;

export function InputField(props: Props) {
  const { label, hint, error, icon, className = "" } = props;

  const renderControl = () => {
    if (props.as === "textarea") {
      const { as: _as, label: _l, hint: _h, error: _e, icon: _i, className: _c, ...rest } = props;
      return <textarea className={`cloud-textarea ${error ? "has-error" : ""}`.trim()} {...rest} />;
    }

    if (props.as === "select") {
      const {
        as: _as,
        label: _l,
        hint: _h,
        error: _e,
        icon: _i,
        className: _c,
        children,
        ...rest
      } = props;
      return (
        <select className={`cloud-select ${error ? "has-error" : ""}`.trim()} {...rest}>
          {children}
        </select>
      );
    }

    const { as: _as, label: _l, hint: _h, error: _e, icon: _i, className: _c, ...rest } = props;
    return (
      <input
        className={`cloud-input ${icon ? "has-icon" : ""} ${error ? "has-error" : ""}`.trim()}
        {...rest}
      />
    );
  };

  return (
    <label className={`cloud-field ${className}`.trim()}>
      {label && <span className="cloud-field-label">{label}</span>}
      <span className="cloud-field-control">
        {icon && props.as !== "textarea" && props.as !== "select" && (
          <span className="cloud-field-icon" aria-hidden="true">
            {icon}
          </span>
        )}
        {renderControl()}
      </span>
      {error ? (
        <span className="cloud-field-error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="cloud-field-hint">{hint}</span>
      ) : null}
    </label>
  );
}
