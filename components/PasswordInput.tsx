'use client';

import { useEffect, useRef, useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useMerchantLanguage } from '@/components/portal/merchant-language-provider';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  /** Names the field and its button for screen readers, e.g. "New password". */
  label: string;
};

/** A password field with a button to show or hide what was typed. Hidden at first, and again on submit. */
export default function PasswordInput({ label, className = '', style, disabled, ...input }: Props) {
  const { t } = useMerchantLanguage();
  const ref = useRef<HTMLInputElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const form = ref.current?.form;
    const hide = () => setVisible(false);
    form?.addEventListener('submit', hide);
    return () => form?.removeEventListener('submit', hide);
  }, []);

  const Icon = visible ? EyeOff : Eye;
  const action = t(visible ? 'auth.password.hide' : 'auth.password.show', { label });

  return (
    <span className="relative block">
      <input
        {...input}
        ref={ref}
        type={visible ? 'text' : 'password'}
        aria-label={label}
        disabled={disabled}
        // Shown as text, it must still not be corrected or sent to a spelling service.
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        // Edge draws its own reveal button; one is enough.
        className={`${className} [&::-ms-reveal]:hidden`}
        style={{ ...style, paddingRight: 44 }}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        disabled={disabled}
        aria-label={action}
        title={action}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-lg text-gray-500 hover:text-gray-800 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current disabled:opacity-50"
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </button>
    </span>
  );
}
