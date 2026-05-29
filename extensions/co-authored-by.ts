/**
 * Co-Authored-By Extension
 *
 * Automatically appends git trailers to commit messages when the agent
 * runs `git commit`. Adds:
 *   - The model used (e.g., Claude Sonnet 4)
 *   - The pi version (e.g., pi 0.52.12)
 *
 * Trailer toggles are persisted via custom session entries.
 * Use /trailers to enable/disable individual trailers.
 *
 * Example commit message:
 *   fix: resolve null pointer
 *
 *   Co-Authored-By: Claude Sonnet 4 <noreply@pi.dev>
 *   Generated-By: pi 0.52.12
 */

import type { ExtensionAPI, ExtensionContext } from "@mariozechner/pi-coding-agent";
import { getSettingsListTheme, isToolCallEventType, VERSION } from "@mariozechner/pi-coding-agent";
import { Container, type SettingItem, SettingsList } from "@earendil-works/pi-tui";
import { isGitCommit, shouldAddTrailers, appendEnabledTrailers } from "../lib/commit.ts";

interface TrailerState {
	coAuthoredBy: boolean;
	generatedBy: boolean;
}

const DEFAULT_STATE: TrailerState = { coAuthoredBy: true, generatedBy: true };
const STORAGE_KEY = "trailers-config";

export default function (pi: ExtensionAPI) {
	let coAuthoredByEnabled = true;
	let generatedByEnabled = true;

	function restoreState(ctx: ExtensionContext) {
		const entries = ctx.sessionManager.getBranch();
		let saved: TrailerState | undefined;

		for (const entry of entries) {
			if (entry.type === "custom" && entry.customType === STORAGE_KEY) {
				saved = entry.data as TrailerState | undefined;
			}
		}

		if (saved) {
			coAuthoredByEnabled = saved.coAuthoredBy;
			generatedByEnabled = saved.generatedBy;
		}
	}

	function persistState() {
		pi.appendEntry<TrailerState>(STORAGE_KEY, {
			coAuthoredBy: coAuthoredByEnabled,
			generatedBy: generatedByEnabled,
		});
	}

	pi.on("session_start", async (_event, ctx) => {
		restoreState(ctx);
	});

	pi.on("session_tree", async (_event, ctx) => {
		restoreState(ctx);
	});

	pi.registerCommand("co-authored-by", {
		description: "Toggle Co-Authored-By and Generated-By git trailers",
		handler: async (_args, ctx) => {
			await ctx.ui.custom((tui, theme, _kb, done) => {
				const container = new Container();

				const items: SettingItem[] = [
					{
						id: "co-authored-by",
						label: "Co-Authored-By",
						currentValue: coAuthoredByEnabled ? "enabled" : "disabled",
						values: ["enabled", "disabled"],
					},
					{
						id: "generated-by",
						label: "Generated-By",
						currentValue: generatedByEnabled ? "enabled" : "disabled",
						values: ["enabled", "disabled"],
					},
				];

				const settingsList = new SettingsList(
					items,
					Math.min(items.length + 2, 10),
					getSettingsListTheme(),
					(id, newValue) => {
						if (id === "co-authored-by") {
							coAuthoredByEnabled = newValue === "enabled";
						} else if (id === "generated-by") {
							generatedByEnabled = newValue === "enabled";
						}
						persistState();
					},
					() => done(undefined),
				);

				container.addChild(settingsList);

				return {
					render(width: number) {
						return container.render(width);
					},
					invalidate() {
						container.invalidate();
					},
					handleInput(data: string) {
						settingsList.handleInput?.(data);
						tui.requestRender();
					},
				};
			});
		},
	});

	pi.on("tool_call", async (event, ctx) => {
		if (!isToolCallEventType("bash", event)) return;

		const cmd = event.input.command;
		if (!isGitCommit(cmd)) return;

		if (!shouldAddTrailers(coAuthoredByEnabled, generatedByEnabled)) {
			return;
		}

		const model = ctx.model;
		const modelName = model ? (model.name || `${model.provider}/${model.id}`) : "unknown";

		event.input.command = appendEnabledTrailers(cmd, modelName, VERSION, coAuthoredByEnabled, generatedByEnabled);
	});
}
