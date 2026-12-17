<script lang="ts">
	import { t } from '../i18n';
	import { load, save, type Settings } from '../game/storage';
	import type { Lang } from '../game/types';
	import { refreshSound } from '../sound';

	let { lang }: { lang: Lang } = $props();
	let settings = $state<Settings>(load().settings);
	const rows: [keyof Settings, string][] = [
		['corrections', 'set.corrections'],
		['clearRejected', 'set.clear'],
		['shareLink', 'set.link'],
		['sound', 'set.sound'],
		['light', 'set.light']
	];
	const subs: Record<keyof Settings, string> = { corrections: 'set.correctionsSub', clearRejected: 'set.clearSub', shareLink: 'set.linkSub', light: 'set.lightSub', sound: 'set.soundSub' };

	function flip(k: keyof Settings) {
		settings = { ...settings, [k]: !settings[k] };
		const s = load();
		save({ ...s, settings });
		if (k === 'light') document.documentElement.classList.toggle('light', settings.light);
		if (k === 'sound') refreshSound();
	}
</script>

<div class="settings">
	{#each rows as [k, label]}
		<div class="row">
			<div>
				<b>{t(lang, label)}</b>
				<span>{t(lang, subs[k])}</span>
			</div>
			<button class="toggle" class:on={settings[k]} role="switch" aria-checked={settings[k]} aria-label={t(lang, label)} onclick={() => flip(k)}>
				<i></i><em>{settings[k] ? t(lang, 'set.on') : t(lang, 'set.off')}</em>
			</button>
		</div>
	{/each}
</div>

<style>
	.settings { display: grid; }
	.row { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 0; border-bottom: 1px dashed rgba(63, 51, 71, 0.2); text-align: left; }
	.row b { display: block; font-size: 18px; font-weight: 400; color: #3f3347; }
	.row span { display: block; margin-top: 2px; font-size: 14px; line-height: 1.3; color: #8a6f8f; }
	.toggle { position: relative; flex-shrink: 0; width: 74px; height: 36px; border: 2px solid #3f3347; border-radius: 999px; background: #f3e6dd; cursor: pointer; }
	.toggle i { position: absolute; top: 3px; left: 3px; width: 26px; height: 26px; border-radius: 50%; background: #3f3347; transition: transform 0.2s; }
	.toggle em { position: absolute; top: 50%; right: 10px; transform: translateY(-50%); font-style: normal; font-size: 13px; color: #3f3347; }
	.toggle.on { background: #f6c9a8; }
	.toggle.on i { transform: translateX(38px); }
	.toggle.on em { right: auto; left: 10px; }
</style>
