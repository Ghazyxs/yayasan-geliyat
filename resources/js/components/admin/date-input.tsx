import { type ComponentProps, useRef } from 'react';
import { KegiatanNavIcon } from '@/components/admin-nav-icons';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type DateInputProps = Omit<ComponentProps<'input'>, 'type' | 'ref'> & {
    pickerLabel: string;
    containerClassName?: string;
};

export function DateInput({
    pickerLabel,
    containerClassName,
    className,
    disabled,
    readOnly,
    ...props
}: DateInputProps) {
    const inputRef = useRef<HTMLInputElement>(null);

    return (
        <div className={cn('relative w-full min-w-0', containerClassName)}>
            <Input
                {...props}
                type="date"
                ref={inputRef}
                disabled={disabled}
                readOnly={readOnly}
                className={cn(
                    className,
                    'pr-10 [&::-webkit-calendar-picker-indicator]:hidden',
                )}
            />
            <button
                type="button"
                aria-label={pickerLabel}
                disabled={disabled || readOnly}
                className="group/nav absolute inset-y-0 right-1 my-auto grid size-8 cursor-pointer place-items-center rounded-md text-[#087f8c] transition-colors hover:bg-[#e8f8fa] focus-visible:bg-[#e8f8fa] focus-visible:outline-2 focus-visible:outline-[#087f8c] active:bg-[#cbebf0] disabled:cursor-default"
                onClick={() => {
                    inputRef.current?.focus();
                    inputRef.current?.showPicker?.();
                }}
            >
                <KegiatanNavIcon className="size-5" />
            </button>
        </div>
    );
}
