import type {ReactNode} from "react";

import type {GuessRoundOutcome} from "../types";

interface IconProps {
    size?: number;
    className?: string;
}

function StrokeIcon({
    size = 16,
    strokeWidth = 2,
    className,
    children,
}: IconProps & {strokeWidth?: number; children: ReactNode}) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
        >
            {children}
        </svg>
    );
}

export function CheckIcon(props: IconProps) {
    return (
        <StrokeIcon strokeWidth={3} {...props}>
            <polyline points="20 6 9 17 4 12" />
        </StrokeIcon>
    );
}

export function CrossIcon(props: IconProps) {
    return (
        <StrokeIcon strokeWidth={3} {...props}>
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
        </StrokeIcon>
    );
}

export function ArrowUpIcon(props: IconProps) {
    return (
        <StrokeIcon strokeWidth={2.5} {...props}>
            <line x1="12" y1="19" x2="12" y2="5" />
            <polyline points="5 12 12 5 19 12" />
        </StrokeIcon>
    );
}

export function SkipIcon(props: IconProps) {
    return (
        <StrokeIcon strokeWidth={2.5} {...props}>
            <polygon points="2 5 12 12 2 19" />
            <polygon points="12 5 22 12 12 19" />
        </StrokeIcon>
    );
}

export function EmptyCircleIcon(props: IconProps) {
    return (
        <StrokeIcon {...props}>
            <circle cx="12" cy="12" r="8" />
        </StrokeIcon>
    );
}

export function ChevronDownIcon(props: IconProps) {
    return (
        <StrokeIcon {...props}>
            <polyline points="6 9 12 15 18 9" />
        </StrokeIcon>
    );
}

export function ChevronLeftIcon(props: IconProps) {
    return (
        <StrokeIcon {...props}>
            <polyline points="15 6 9 12 15 18" />
        </StrokeIcon>
    );
}

export function ChevronRightIcon(props: IconProps) {
    return (
        <StrokeIcon {...props}>
            <polyline points="9 6 15 12 9 18" />
        </StrokeIcon>
    );
}

export function SkipToEndIcon(props: IconProps) {
    return (
        <StrokeIcon {...props}>
            <polyline points="6 6 12 12 6 18" />
            <line x1="17" y1="6" x2="17" y2="18" />
        </StrokeIcon>
    );
}

export function PinIcon({size = 16, className}: IconProps) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="currentColor"
            className={className}
        >
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
        </svg>
    );
}

const OUTCOME_ICONS = {
    correct: {Icon: CheckIcon, color: "text-green-500"},
    incorrect: {Icon: CrossIcon, color: "text-red-500"},
    partial: {Icon: ArrowUpIcon, color: "text-blue-500"},
    skipped: {Icon: SkipIcon, color: "text-yellow-500"},
};

export function OutcomeIcon({outcome, size, className = ""}: IconProps & {outcome: GuessRoundOutcome}) {
    const {Icon, color} = OUTCOME_ICONS[outcome];
    return <Icon size={size} className={`${color} ${className}`} />;
}
