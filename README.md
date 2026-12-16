# Ditoo

**¿Piensas como los demás o eres único?** Un juego diario en el navegador: 7 preguntas al día, iguales para todo el mundo, 25 segundos cada una.

- **Eco**: di lo que diría la mayoría.
- **Eclipse**: di lo que nadie más diría.

Cuanto mejor respondes, más alto sube tu espora. Al final sabes qué Ditoo eres (común, raro, único o legendario) y lo compartes.

## Desarrollo

```sh
npm install
npm run dev
```

## Estructura

- `src/lib/game/` — puntuación (`scoring.ts`), día del juego (`daily.ts`), guardado local (`storage.ts`) y texto para compartir (`share.ts`).
- `src/lib/data/` — preguntas y respuestas válidas por idioma (`es`, `fr`, `en`).
- `src/lib/i18n.ts` — textos de la interfaz en español, francés e inglés.
- `src/routes/+page.svelte` — el juego: escena continua, pregunta, vuelo animado (GSAP) y resultado.

## Hoja de ruta

1. ✅ Juego diario sin cuenta, en 3 idiomas, con racha local y resultado para compartir.
2. Supabase: preguntas y respuestas en la base de datos, rareza calculada con las respuestas reales.
3. Login con Google y clasificación (mundo, país, amigos, racha).
4. Pago único de 5 € con Stripe: archivo e ilimitado.
5. Modo grupo de 2 a 8 en tiempo real.

## Publicar en Cloudflare Pages

- Repositorio: `lauraocampogil/ditoo`, rama de producción `main`.
- Framework preset: SvelteKit (o «None»).
- Comando de build: `npm run build`
- Carpeta de salida: `build`
- Node: versión 22 (archivo `.nvmrc`).

La web es 100 % estática; Supabase (cuentas, amigos, grupo, comprobación con IA) se usa desde el navegador.
