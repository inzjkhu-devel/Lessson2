import type {ComponentProps} from 'react';
// Local shadcn-style primitive with native button semantics.
export function Button({variant='primary',className='',...props}:ComponentProps<'button'>&{variant?:'primary'|'outline'}) {
 return <button className={['button',variant,className].join(' ')} {...props}/>;
}