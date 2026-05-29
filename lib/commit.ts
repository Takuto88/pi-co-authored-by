/**
 * Pure logic for detecting and rewriting git commit commands with trailers.
 * Separated from the pi extension API for testability.
 */

/** Check if a command is a `git commit` with a -m message flag. */
export function isGitCommit(cmd: string): boolean {
	const normalized = cmd.replace(/\\\n/g, " ");
	return /\bgit\s+commit\b/.test(normalized) && /\s-[^\s]*m\b/.test(normalized);
}

/** Build the trailers string for Co-Authored-By and Generated-By. */
export function buildTrailers(modelName: string, piVersion: string): string {
	return `Co-Authored-By: ${modelName} <noreply@pi.dev>\\nGenerated-By: pi ${piVersion}`;
}

/** Build the rewritten command with trailers appended. */
export function appendTrailers(cmd: string, modelName: string, piVersion: string): string {
	const trailers = buildTrailers(modelName, piVersion);
	return `${cmd.trimEnd()} -m "" -m $'${trailers}'`;
}

/** Check if trailers should be appended given the current toggle state. */
export function shouldAddTrailers(
	coAuthoredByEnabled: boolean,
	generatedByEnabled: boolean,
): boolean {
	return coAuthoredByEnabled || generatedByEnabled;
}

/** Build the trailers string respecting which trailers are enabled. */
export function buildEnabledTrailers(
	modelName: string,
	piVersion: string,
	coAuthoredByEnabled: boolean,
	generatedByEnabled: boolean,
): string {
	const parts: string[] = [];
	if (coAuthoredByEnabled) {
		parts.push(`Co-Authored-By: ${modelName} <noreply@pi.dev>`);
	}
	if (generatedByEnabled) {
		parts.push(`Generated-By: pi ${piVersion}`);
	}
	if (parts.length === 0) {
		return "";
	}
	return parts.join("\\n");
}

/** Build the rewritten command with only the enabled trailers appended. */
export function appendEnabledTrailers(
	cmd: string,
	modelName: string,
	piVersion: string,
	coAuthoredByEnabled: boolean,
	generatedByEnabled: boolean,
): string {
	const trailers = buildEnabledTrailers(modelName, piVersion, coAuthoredByEnabled, generatedByEnabled);
	if (trailers === "") {
		return cmd;
	}
	return `${cmd.trimEnd()} -m "" -m $'${trailers}'`;
}
