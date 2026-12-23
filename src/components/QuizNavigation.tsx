import {type ReactNode, type RefObject, useRef} from "react";

import {HINT_HIGHLIGHT_CLASS} from "../constants";
import {HintTooltip} from "./HintTooltip";
import {ChevronLeftIcon, ChevronRightIcon, SkipToEndIcon} from "./icons";

interface NavButtonProps {
    label: string;
    disabled: boolean;
    onClick: () => void;
    buttonRef?: RefObject<HTMLButtonElement | null>;
    className?: string;
    children: ReactNode;
}

function NavButton({label, disabled, onClick, buttonRef, className = "", children}: NavButtonProps) {
    return (
        <button
            ref={buttonRef}
            onClick={onClick}
            disabled={disabled}
            aria-label={label}
            title={label}
            className={`w-8 h-8 flex items-center justify-center rounded-md text-neutral-300 enabled:hover:text-white enabled:hover:bg-neutral-800 disabled:text-neutral-600 transition-colors cursor-pointer disabled:cursor-default ${className}`}
        >
            {children}
        </button>
    );
}

interface Props {
    canGoBack: boolean;
    /** Whether an earlier question than the current one is on screen */
    canGoForward: boolean;
    onBack: () => void;
    onForward: () => void;
    onSkipToCurrent: () => void;
    activeHint: "back" | "forward" | null;
    onDismissHint: () => void;
}

/** Buttons for looking back through the questions of a quiz */
export function QuizNavigation({
    canGoBack,
    canGoForward,
    onBack,
    onForward,
    onSkipToCurrent,
    activeHint,
    onDismissHint,
}: Props) {
    const backRef = useRef<HTMLButtonElement>(null);
    const forwardGroupRef = useRef<HTMLDivElement>(null);

    return (
        <div className="flex items-center gap-1 shrink-0">
            <NavButton
                label="Previous question"
                disabled={!canGoBack}
                onClick={onBack}
                buttonRef={backRef}
                className={activeHint === "back" ? HINT_HIGHLIGHT_CLASS : ""}
            >
                <ChevronLeftIcon size={20} />
            </NavButton>
            <div
                ref={forwardGroupRef}
                className={`flex items-center rounded-md ${activeHint === "forward" ? HINT_HIGHLIGHT_CLASS : ""}`}
            >
                <NavButton label="Next question" disabled={!canGoForward} onClick={onForward}>
                    <ChevronRightIcon size={20} />
                </NavButton>
                <NavButton label="Skip to current question" disabled={!canGoForward} onClick={onSkipToCurrent}>
                    <SkipToEndIcon size={20} />
                </NavButton>
            </div>

            {activeHint === "back" && (
                <HintTooltip key="back" anchorRef={backRef} placement="below" onDismiss={onDismissHint}>
                    <p>Want another look? Use this button to go back to previous questions.</p>
                </HintTooltip>
            )}
            {activeHint === "forward" && (
                <HintTooltip key="forward" anchorRef={forwardGroupRef} placement="below" onDismiss={onDismissHint}>
                    <p>
                        Use <ChevronRightIcon size={16} className="inline align-[-3px]" /> to go forward one question,
                        or <SkipToEndIcon size={16} className="inline align-[-3px]" /> to skip back to the current one.
                    </p>
                </HintTooltip>
            )}
        </div>
    );
}
