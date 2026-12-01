document.querySelectorAll('#coffee-collection .home-bag-turn').forEach((button) => {
  button.addEventListener('click', () => {
    const showBack = button.classList.toggle('is-back');
    button.setAttribute('aria-label', 'Show ' + (showBack ? 'front' : 'back') + ' of ' + button.dataset.bagName + ' bag');
  });
});
