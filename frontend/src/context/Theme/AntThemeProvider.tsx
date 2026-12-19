import { App, ConfigProvider, theme as antdTheme } from "antd";
import type { ThemeConfig } from "antd";
import { useMemo } from "react";
import useTheme from "./useTheme";
import type { Theme } from "../../types";

// Read the original Curovox variables after CSS has loaded. Ant Design derives
// palettes from seed colors, so pass resolved colors rather than "var(...)".
function readCurovoxTokens(mode: Theme): ThemeConfig {
	const styles = getComputedStyle(document.documentElement);
	const token = (name: string) => styles.getPropertyValue(name).trim();
	const light = mode === "light";
	const accent = token("--accent");
	const text = token("--text");
	const card = token("--card");
	const border = token("--border");
	const input = token("--form-input-bg");
	const inputBorder = token("--form-input-border");
	const header = token("--table-header");

	return {
		algorithm: light ? antdTheme.defaultAlgorithm : antdTheme.darkAlgorithm,
		token: {
			colorPrimary: accent,
			colorPrimaryBg: token("--accent-bg"),
			colorBgBase: token("--bg"),
			colorTextBase: text,
			colorBgLayout: token("--bg"),
			colorBgContainer: card,
			colorBgElevated: token("--cardconfimBox"),
			colorText: text,
			colorTextSecondary: light ? token("--disc-secondary") : token("--btn-disabled-text"),
			colorTextPlaceholder: light ? token("--disc-secondary") : token("--btn-disabled-text"),
			colorBorder: border,
			colorBorderSecondary: token("--table-border"),
			colorSuccess: token("--count-success"),
			colorWarning: token("--count-warning"),
			colorError: token("--form-danger"),
			fontFamily: '"Roboto Condensed", sans-serif',
			borderRadius: 4,
			controlHeight: 40,
		},
		components: {
			Layout: { siderBg: card, bodyBg: token("--bg"), headerBg: card },
			Menu: {
				itemBg: card, itemColor: text,
				itemSelectedBg: token("--accent-bg"), itemSelectedColor: accent,
				itemHoverBg: token("--accent-bg"), itemHoverColor: accent,
				itemDisabledColor: light ? token("--disc-secondary") : token("--btn-disabled-text"),
				darkItemBg: card,
			},
			Card: { colorBgContainer: card, colorBorderSecondary: border },
			Table: {
				colorBgContainer: token("--table-bg"),
				headerBg: header,
				headerColor: light ? token("--badge-text") : text,
				borderColor: token("--table-border"),
				rowHoverBg: token("--table-hover"),
				cellPaddingBlock: 12,
			},
			Input: {
				colorBgContainer: input,
				colorBorder: inputBorder,
				activeBorderColor: accent,
				hoverBorderColor: accent,
				colorTextPlaceholder: light ? token("--disc-secondary") : token("--btn-disabled-text"),
			},
			Button: {
				colorPrimary: accent,
				colorPrimaryHover: accent,
				colorPrimaryActive: accent,
				primaryColor: light ? token("--badge-text") : token("--bg"),
				controlHeightLG: 42,
			},
			Segmented: {
				trackBg: token("--form-input-bg"),
				itemSelectedBg: token("--accent-bg"),
				itemSelectedColor: accent,
				itemColor: text,
				itemHoverColor: accent,
			},
			Dropdown: { colorBgElevated: token("--cardconfimBox"), colorText: text },
			Drawer: { colorBgElevated: card, colorText: text },
			Avatar: { colorBgContainer: accent, colorText: light ? token("--badge-text") : token("--bg") },
			Tag: { colorText: text },
			Tooltip: { colorBgSpotlight: token("--cardconfimBox"), colorTextLightSolid: text },
			Modal: { contentBg: token("--cardconfimBox"), headerBg: token("--cardconfimBox") },
			Empty: { colorTextDescription: token("--text-muted") },
			Skeleton: { colorFill: border },
			Notification: { colorBgElevated: token("--cardconfimBox"), colorText: text },
		},
	};
}

export default function AntThemeProvider({ children }: { children: React.ReactNode }) {
	const { theme } = useTheme();
	const config = useMemo(() => readCurovoxTokens(theme), [theme]);

	return (
		<ConfigProvider theme={config}>
			<App>{children}</App>
		</ConfigProvider>
	);
}
