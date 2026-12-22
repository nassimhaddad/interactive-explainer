// The page where customers order.
export const order = cart => fetch('/orders', {method: 'POST', body: JSON.stringify(cart)});
