---
trigger: always_on
description: Prohibición de ejecutar acciones en Git en este proyecto
---

# No realizar acciones en Git

A partir de este momento, **queda estrictamente prohibido ejecutar cualquier acción o comando de Git** en este proyecto (`git add`, `git commit`, `git push`, `git pull`, `git merge`, `git rebase`, `git checkout`, `git switch`, `git reset`, `git stash`, `git branch`, `git tag`, `git status`, `git diff`, etc.), salvo que el usuario lo solicite de forma explícita en su mensaje.

- Al ejecutar planes o habilidades (como `writing-plans`, `executing-plans`, `subagent-driven-development` o `finishing-a-development-branch`), **omite todos los pasos de Git** (no hagas `git add`, `git commit`, creación/fusión de ramas ni worktrees).
- Deja los archivos modificados directamente en el árbol de trabajo para que el usuario gestione Git manualmente.
