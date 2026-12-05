'use client';

import { useActionState } from 'react';
import { KeyRound, LoaderCircle, UserPlus } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import {
  joinWithInvite,
  resetWithLink,
  type JoinErrors,
  type JoinState,
  type ResetState,
} from '@/lib/invite-actions';
import PasswordInput from './PasswordInput';
import { card, fieldError, hint, input, label, primaryButton } from './styles';

type Props = { mode: 'join'; token: string } | { mode: 'reset'; token: string; email: string };

const JOIN_STATE: JoinState = { errors: {}, values: { name: '', email: '' } };
const RESET_STATE: ResetState = { errors: {} };

/** Creates an account from an invitation, or sets a new password from a reset link. */
export default function JoinForm(props: Props) {
  const [joinState, joinAction, joining] = useActionState(
    joinWithInvite.bind(null, props.token),
    JOIN_STATE,
  );
  const [resetState, resetAction, resetting] = useActionState(
    resetWithLink.bind(null, props.token),
    RESET_STATE,
  );
  const { m, format } = useI18n();
  const text = m.join;
  const join = props.mode === 'join';
  const errors: JoinErrors = join ? joinState.errors : resetState.errors;
  const pending = join ? joining : resetting;

  const field = (
    name: keyof JoinErrors,
    title: string,
    { type, ...attributes }: React.InputHTMLAttributes<HTMLInputElement>,
    help?: string,
  ) => {
    const props = {
      id: `join-${name}`,
      name,
      required: true,
      'aria-invalid': errors[name] ? true : undefined,
      'aria-describedby': errors[name] ? `join-${name}-error` : undefined,
      className: input,
      ...attributes,
    };
    return (
      <div>
        <label htmlFor={props.id} className={label}>
          {title}
        </label>
        {type === 'password' ? <PasswordInput {...props} /> : <input type={type} {...props} />}
        {help && <p className={hint}>{help}</p>}
        {errors[name] && (
          <p id={`join-${name}-error`} className={fieldError}>
            {text.errors[errors[name]]}
          </p>
        )}
      </div>
    );
  };

  return (
    <form
      action={join ? joinAction : resetAction}
      noValidate
      className={`${card} grid gap-4 shadow-soft`}
    >
      <div>
        <h1 className="text-[1.6rem]">{join ? text.title : text.resetTitle}</h1>
        <p className="mt-1 text-[0.92rem] text-muted">
          {props.mode === 'join' ? text.intro : format(text.resetIntro, { email: props.email })}
        </p>
      </div>
      {join && (
        <>
          {field('name', text.name, {
            autoComplete: 'name',
            defaultValue: joinState.values.name,
            maxLength: 80,
          })}
          {field('email', text.email, {
            type: 'email',
            autoComplete: 'email',
            defaultValue: joinState.values.email,
          })}
        </>
      )}
      {props.mode === 'reset' && (
        <input type="hidden" name="username" autoComplete="username" value={props.email} />
      )}
      {field(
        'password',
        text.password,
        { type: 'password', autoComplete: 'new-password', minLength: 8, maxLength: 128 },
        text.passwordHint,
      )}
      {field('passwordAgain', text.passwordAgain, {
        type: 'password',
        autoComplete: 'new-password',
      })}
      {errors.form && (
        <p
          role="alert"
          className="rounded-xl bg-danger-soft px-4 py-3 text-[0.92rem] font-semibold text-danger"
        >
          {text.errors[errors.form]}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${primaryButton} w-full`}>
        {pending ? (
          <LoaderCircle size={18} aria-hidden="true" className="animate-spin" />
        ) : join ? (
          <UserPlus size={18} aria-hidden="true" />
        ) : (
          <KeyRound size={18} aria-hidden="true" />
        )}
        {join ? text.submit : text.resetSubmit}
      </button>
    </form>
  );
}
