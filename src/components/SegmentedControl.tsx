interface Option<T extends string> {
    value: T;
    label: string;
}

interface Props<T extends string> {
    options: readonly Option<T>[];
    value: T;
    onChange: (value: T) => void;
    size?: "sm" | "md" | "lg";
    activeClassName?: string;
    className?: string;
}

const SIZE_CLASSES = {
    sm: "px-3 py-1.5 text-sm",
    md: "px-4 py-2 text-sm",
    lg: "px-4 py-2.5 text-base",
};

export function SegmentedControl<T extends string>({
    options,
    value,
    onChange,
    size = "sm",
    activeClassName = "bg-neutral-600 text-white",
    className = "",
}: Props<T>) {
    return (
        <div className={`flex gap-1 bg-neutral-800 rounded-lg p-1 ${className}`}>
            {options.map((opt) => (
                <button
                    key={opt.value}
                    onClick={() => opt.value !== value && onChange(opt.value)}
                    className={`${SIZE_CLASSES[size]} rounded-md font-medium transition-colors cursor-pointer ${
                        opt.value === value ? activeClassName : "text-neutral-400 hover:text-white"
                    }`}
                >
                    {opt.label}
                </button>
            ))}
        </div>
    );
}
