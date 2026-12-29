/** The link to the source code, which stands in index.html. The game must not take its keys, nor the link those of the game. */
export function attachSourceLink(link: HTMLElement) {
  link.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') event.stopPropagation();
  });
  // Else the next Enter would follow it again.
  link.addEventListener('click', () => link.blur());
  return {
    show(isShown: boolean) {
      link.hidden = !isShown;
    },
  };
}
