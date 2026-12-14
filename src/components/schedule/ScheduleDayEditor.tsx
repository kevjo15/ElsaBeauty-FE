import type { ChangeEvent } from "react";

export type ScheduleTimeField =
  | "startTime"
  | "endTime"
  | "breakStart"
  | "breakEnd";

export interface ScheduleDayValue {
  active: boolean;
  startTime: string;
  endTime: string;
  breakEnabled: boolean;
  breakStart: string;
  breakEnd: string;
}

interface ScheduleDayEditorProps {
  idPrefix: string;
  label: string;
  value: ScheduleDayValue;
  onToggleActive: () => void;
  onToggleBreak: () => void;
  onTimeChange: (field: ScheduleTimeField, value: string) => void;
}

const TimeField = ({
  id,
  label,
  value,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  disabled: boolean;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}) => (
  <label htmlFor={id} className="form-control gap-1 min-w-0">
    <span className="text-xs font-medium text-base-content/70">{label}</span>
    <input
      id={id}
      type="time"
      className="input input-bordered input-sm w-full min-w-0"
      value={value}
      disabled={disabled}
      onChange={onChange}
    />
  </label>
);

const ScheduleDayEditor = ({
  idPrefix,
  label,
  value,
  onToggleActive,
  onToggleBreak,
  onTimeChange,
}: ScheduleDayEditorProps) => {
  const activeId = `${idPrefix}-active`;
  const breakId = `${idPrefix}-break`;

  return (
    <fieldset
      className={`rounded-xl border p-3 sm:p-4 transition-colors ${
        value.active ? "border-base-300 bg-base-100" : "border-base-300/70 bg-base-200/35"
      }`}
    >
      <legend className="sr-only">{label}</legend>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={activeId} className="flex min-w-0 cursor-pointer items-center gap-3">
          <input
            id={activeId}
            type="checkbox"
            className="checkbox checkbox-primary checkbox-sm"
            checked={value.active}
            onChange={onToggleActive}
          />
          <span className={`capitalize font-medium ${value.active ? "" : "text-base-content/70"}`}>
            {label}
          </span>
        </label>
        <span className="text-xs text-base-content/70">
          {value.active ? "Arbetsdag" : "Ledig"}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <TimeField
          id={`${idPrefix}-start`}
          label="Starttid"
          value={value.startTime}
          disabled={!value.active}
          onChange={(event) => onTimeChange("startTime", event.target.value)}
        />
        <TimeField
          id={`${idPrefix}-end`}
          label="Sluttid"
          value={value.endTime}
          disabled={!value.active}
          onChange={(event) => onTimeChange("endTime", event.target.value)}
        />
      </div>

      <div className="mt-3 border-t border-base-300/70 pt-3">
        <label
          htmlFor={breakId}
          className={`flex items-center gap-2 text-sm ${
            value.active ? "cursor-pointer" : "cursor-not-allowed text-base-content/45"
          }`}
        >
          <input
            id={breakId}
            type="checkbox"
            className="checkbox checkbox-primary checkbox-sm"
            checked={value.breakEnabled}
            disabled={!value.active}
            onChange={onToggleBreak}
          />
          Lägg till rast
        </label>

        {value.active && value.breakEnabled && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <TimeField
              id={`${idPrefix}-break-start`}
              label="Rast från"
              value={value.breakStart}
              disabled={false}
              onChange={(event) => onTimeChange("breakStart", event.target.value)}
            />
            <TimeField
              id={`${idPrefix}-break-end`}
              label="Rast till"
              value={value.breakEnd}
              disabled={false}
              onChange={(event) => onTimeChange("breakEnd", event.target.value)}
            />
          </div>
        )}
      </div>
    </fieldset>
  );
};

export default ScheduleDayEditor;
