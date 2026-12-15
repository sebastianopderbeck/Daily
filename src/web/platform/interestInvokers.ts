export const supportsInterestInvokers = (): boolean => typeof HTMLButtonElement === 'function' && 'interestForElement' in HTMLButtonElement.prototype
