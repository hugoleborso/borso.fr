export const HIDDEN_CONTROLS = `(() => {
  const sheets = [...document.querySelectorAll('[role=dialog],[role=alertdialog],dialog[open]')].filter((sheet) => sheet.checkVisibility({ visibilityProperty: true }) && sheet.getBoundingClientRect().height > 8);
  const scope = sheets.at(-1) ?? document;
  const page = document.scrollingElement;
  const isFixed = (element) => element !== null && (getComputedStyle(element).position === 'fixed' || isFixed(element.parentElement));
  const isScrolledByThePage = (control) => page.scrollHeight > page.clientHeight + 1 && !isFixed(control);
  const isInList = (element) => element !== null && element !== document.body && ((element.scrollHeight > element.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(element).overflowY)) || isInList(element.parentElement));
  return [...scope.querySelectorAll('a[href],button,input,select,textarea')].filter((control) => control.checkVisibility({ visibilityProperty: true }) && control.closest('[aria-hidden=true]') === null && !isInList(control.parentElement) && !isScrolledByThePage(control)).flatMap((control) => {
    const drawn = getComputedStyle(control);
    const isBare = control.matches('a,button') && drawn.backgroundColor === 'rgba(0, 0, 0, 0)' && drawn.backgroundImage === 'none' && drawn.boxShadow === 'none' && ['Top', 'Right', 'Bottom', 'Left'].every((side) => drawn['border' + side + 'Width'] === '0px');
    const inside = document.createRange();
    inside.selectNodeContents(control);
    const [own, text] = [control.getBoundingClientRect(), (isBare ? inside : control).getBoundingClientRect()];
    const [left, top] = [Math.max(own.left, text.left), Math.max(own.top, text.top)];
    const [right, bottom] = [Math.min(own.right, text.right), Math.min(own.bottom, text.bottom)];
    const [width, height] = [right - left, bottom - top];
    if (width < 8 || height < 8) return [];
    const style = getComputedStyle(control);
    const curveOf = (corner) => {
      const radii = style['border' + corner + 'Radius'].split(' ');
      return [[width, radii[0]], [height, radii.at(-1)]].map(([side, radius]) => (radius.endsWith('%') ? side / 100 : 1) * parseFloat(radius) || 1);
    };
    const [topLeft, topRight, bottomLeft, bottomRight] = ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].map(curveOf);
    const shrink = Math.min(1, width / (topLeft[0] + topRight[0]), width / (bottomLeft[0] + bottomRight[0]), height / (topLeft[1] + bottomLeft[1]), height / (topRight[1] + bottomRight[1]));
    const isOutsideTheCurve = (x, y) => [[topLeft, x - left, y - top], [topRight, right - x, y - top], [bottomLeft, x - left, bottom - y], [bottomRight, right - x, bottom - y]].some(([curve, fromSide, fromEdge]) => {
      const intoX = 1 - fromSide / (curve[0] * shrink);
      const intoY = 1 - fromEdge / (curve[1] * shrink);
      return intoX > 0 && intoY > 0 && Math.hypot(intoX, intoY) > 0.95;
    });
    const points = [left + 3, left + width / 4, left + width / 2, right - width / 4, right - 3].flatMap((x) => [top + 3, top + height / 2, bottom - 3].map((y) => [x, y]));
    const isHidden = points.filter(([x, y]) => !isOutsideTheCurve(x, y)).some(([x, y]) => {
      const hit = document.elementFromPoint(x, y);
      if (hit === null) return true;
      const isOnItsField = control.matches('input') && hit.closest('button') !== null && control.parentElement.contains(hit.closest('button'));
      return !(isOnItsField || control.contains(hit) || hit.contains(control) || hit.closest('label'));
    });
    return isHidden ? ['"' + (control.getAttribute('aria-label') || control.textContent || control.name).trim().slice(0, 40) + '" is partly hidden, ' + Math.round(top) + ' to ' + Math.round(bottom) + ' px'] : [];
  }).join(', ');
})()`;
