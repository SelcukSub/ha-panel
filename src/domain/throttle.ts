/** Leading + trailing throttle: fires immediately, then at most once per `ms` with the latest arguments. */
export function throttle<A extends unknown[]>(fn: (...args: A) => void, ms: number) {
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: A | undefined;

  const fire = () => {
    if (!pending) return;
    const args = pending;
    pending = undefined;
    last = Date.now();
    fn(...args);
  };

  const wrapped = (...args: A) => {
    pending = args;
    const wait = ms - (Date.now() - last);
    if (wait <= 0 && !timer) {
      fire();
      return;
    }
    if (!timer) {
      timer = setTimeout(() => {
        timer = undefined;
        fire();
      }, Math.max(wait, 0));
    }
  };

  wrapped.flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = undefined;
    }
    fire();
  };

  wrapped.cancel = () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
    pending = undefined;
  };

  return wrapped;
}
