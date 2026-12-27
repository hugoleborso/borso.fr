export const TEXT_TARGET_PREFIX = 'text=';
const CONTROL_SELECTOR =
  'button, a[href], label, summary, [role=button], [role=link], [role=tab], [role=option], [role=checkbox], [role=radio], [role=switch], [role=menuitem]';

export const FIRST_VISIBLE_SCRIPT = `const firstVisible = (target) => {
      if (!target.startsWith(${JSON.stringify(TEXT_TARGET_PREFIX)})) {
        return [...document.querySelectorAll(target)].find((element) => element.checkVisibility());
      }
      const name = target.slice(${TEXT_TARGET_PREFIX.length}).trim();
      const open = [...document.querySelectorAll(':modal')].at(-1) ?? document.body;
      const named = [...open.querySelectorAll('*')].filter(
        (element) =>
          [element.getAttribute('aria-label'), element.textContent, element.innerText].some(
            (label) => label?.trim() === name,
          ) &&
          element.checkVisibility(),
      );
      const innermost = named.filter((element) => !named.some((other) => other !== element && element.contains(other)));
      const controls = innermost.map((element) => element.closest(${JSON.stringify(CONTROL_SELECTOR)}));
      return controls.find((control) => control !== null) ?? innermost[0];
    };`;
