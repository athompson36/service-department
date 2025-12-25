import SwiftUI
#if os(iOS)
import UIKit
#endif

struct AppTheme: Identifiable, Equatable {
    let id: String
    let name: String
    let primary: Color
    let secondary: Color
    let accent: Color
    let background: Color
    let surface: Color
    let textPrimary: Color
    let textSecondary: Color

    // Optional dark variants
    let backgroundDark: Color?
    let surfaceDark: Color?
    let textPrimaryDark: Color?
    let textSecondaryDark: Color?

    // Semantic roles
    let success: Color
    let warning: Color
    let error: Color
    let info: Color
    let separator: Color
    let border: Color

    // Optional dark variants for semantic roles
    let successDark: Color?
    let warningDark: Color?
    let errorDark: Color?
    let infoDark: Color?
    let separatorDark: Color?
    let borderDark: Color?
}

extension AppTheme {
    func background(for scheme: ColorScheme) -> Color {
        scheme == .dark ? (backgroundDark ?? background) : background
    }
    func surface(for scheme: ColorScheme) -> Color {
        scheme == .dark ? (surfaceDark ?? surface) : surface
    }
    func textPrimary(for scheme: ColorScheme) -> Color {
        scheme == .dark ? (textPrimaryDark ?? textPrimary) : textPrimary
    }
    func textSecondary(for scheme: ColorScheme) -> Color {
        scheme == .dark ? (textSecondaryDark ?? textSecondary) : textSecondary
    }
    func success(for scheme: ColorScheme) -> Color {
        scheme == .dark ? (successDark ?? success) : success
    }
    func warning(for scheme: ColorScheme) -> Color {
        scheme == .dark ? (warningDark ?? warning) : warning
    }
    func error(for scheme: ColorScheme) -> Color {
        scheme == .dark ? (errorDark ?? error) : error
    }
    func info(for scheme: ColorScheme) -> Color {
        scheme == .dark ? (infoDark ?? info) : info
    }
    func separator(for scheme: ColorScheme) -> Color {
        scheme == .dark ? (separatorDark ?? separator) : separator
    }
    func border(for scheme: ColorScheme) -> Color {
        scheme == .dark ? (borderDark ?? border) : border
    }
}

extension AppTheme {
    // Drew Spaceman: deep cosmic base with neon accents
    // Palette: Cosmic Navy #0B1020, Deep Space #0F1B2D, Nebula Purple #6C2BD9, Neon Magenta #FF2D95, Electric Cyan #00E5FF, Starlight #D1E8FF
    static let drewSpaceman = AppTheme(
        id: "drew-spaceman",
        name: "Drew Spaceman",
        primary: Color(hex: "#6C2BD9"),      // Nebula Purple (main tint)
        secondary: Color(hex: "#00E5FF"),    // Electric Cyan (secondary actions)
        accent: Color(hex: "#FF2D95"),       // Neon Magenta (highlights)
        background: Color(hex: "#0B1020"),   // Cosmic Navy (light-mode bg, still dark aesthetic)
        surface: Color(hex: "#0F1B2D"),      // Deep Space (cards, panels)
        textPrimary: Color(hex: "#D1E8FF"),  // Starlight (high contrast on dark)
        textSecondary: Color.white.opacity(0.7),
        backgroundDark: Color(hex: "#0B0F12"),
        surfaceDark: Color(hex: "#111418"),
        textPrimaryDark: Color(hex: "#EAF4FF"),
        textSecondaryDark: Color.white.opacity(0.65)
        , success: Color(hex: "#22C55E")
        , warning: Color(hex: "#F59E0B")
        , error: Color(hex: "#EF4444")
        , info: Color(hex: "#38BDF8")
        , separator: Color.white.opacity(0.12)
        , border: Color.white.opacity(0.18)
        , successDark: Color(hex: "#34D399")
        , warningDark: Color(hex: "#FBBF24")
        , errorDark: Color(hex: "#F87171")
        , infoDark: Color(hex: "#60A5FA")
        , separatorDark: Color.white.opacity(0.10)
        , borderDark: Color.white.opacity(0.16)
    )

    static let oceanBreeze = AppTheme(
        id: "ocean-breeze",
        name: "Ocean Breeze",
        primary: Color(hex: "#0A84FF"),
        secondary: Color(hex: "#30D158"),
        accent: Color(hex: "#64D2FF"),
        background: Color(hex: "#F2F7FB"),
        surface: .white,
        textPrimary: Color(hex: "#0A0A0A"),
        textSecondary: Color(hex: "#6B7280"),
        backgroundDark: Color(hex: "#0B0F12"),
        surfaceDark: Color(hex: "#111418"),
        textPrimaryDark: Color(hex: "#F5F7FA"),
        textSecondaryDark: Color(hex: "#A3AAB8")
        , success: Color(hex: "#16A34A")
        , warning: Color(hex: "#D97706")
        , error: Color(hex: "#DC2626")
        , info: Color(hex: "#0EA5E9")
        , separator: Color.black.opacity(0.08)
        , border: Color.black.opacity(0.12)
        , successDark: Color(hex: "#22C55E")
        , warningDark: Color(hex: "#F59E0B")
        , errorDark: Color(hex: "#EF4444")
        , infoDark: Color(hex: "#38BDF8")
        , separatorDark: Color.white.opacity(0.10)
        , borderDark: Color.white.opacity(0.16)
    )

    static let sunsetGlow = AppTheme(
        id: "sunset-glow",
        name: "Sunset Glow",
        primary: Color(hex: "#FF6B6B"),
        secondary: Color(hex: "#FFD166"),
        accent: Color(hex: "#FCA5A5"),
        background: Color(hex: "#FFF8F1"),
        surface: .white,
        textPrimary: Color(hex: "#111827"),
        textSecondary: Color(hex: "#6B7280"),
        backgroundDark: Color(hex: "#0B0F12"),
        surfaceDark: Color(hex: "#111418"),
        textPrimaryDark: Color(hex: "#F5F7FA"),
        textSecondaryDark: Color(hex: "#A3AAB8")
        , success: Color(hex: "#16A34A")
        , warning: Color(hex: "#D97706")
        , error: Color(hex: "#DC2626")
        , info: Color(hex: "#0EA5E9")
        , separator: Color.black.opacity(0.08)
        , border: Color.black.opacity(0.12)
        , successDark: Color(hex: "#22C55E")
        , warningDark: Color(hex: "#F59E0B")
        , errorDark: Color(hex: "#EF4444")
        , infoDark: Color(hex: "#38BDF8")
        , separatorDark: Color.white.opacity(0.10)
        , borderDark: Color.white.opacity(0.16)
    )

    static let forestCalm = AppTheme(
        id: "forest-calm",
        name: "Forest Calm",
        primary: Color(hex: "#2E7D32"),
        secondary: Color(hex: "#81C784"),
        accent: Color(hex: "#4CAF50"),
        background: Color(hex: "#F3F6F4"),
        surface: .white,
        textPrimary: Color(hex: "#0B0F0C"),
        textSecondary: Color(hex: "#667085"),
        backgroundDark: Color(hex: "#0B0F12"),
        surfaceDark: Color(hex: "#111418"),
        textPrimaryDark: Color(hex: "#F5F7FA"),
        textSecondaryDark: Color(hex: "#A3AAB8")
        , success: Color(hex: "#15803D")
        , warning: Color(hex: "#CA8A04")
        , error: Color(hex: "#B91C1C")
        , info: Color(hex: "#0EA5E9")
        , separator: Color.black.opacity(0.08)
        , border: Color.black.opacity(0.12)
        , successDark: Color(hex: "#22C55E")
        , warningDark: Color(hex: "#F59E0B")
        , errorDark: Color(hex: "#EF4444")
        , infoDark: Color(hex: "#38BDF8")
        , separatorDark: Color.white.opacity(0.10)
        , borderDark: Color.white.opacity(0.16)
    )

    static let royalIndigo = AppTheme(
        id: "royal-indigo",
        name: "Royal Indigo",
        primary: Color(hex: "#6366F1"),
        secondary: Color(hex: "#A78BFA"),
        accent: Color(hex: "#93C5FD"),
        background: Color(hex: "#F5F6FF"),
        surface: .white,
        textPrimary: Color(hex: "#0F172A"),
        textSecondary: Color(hex: "#64748B"),
        backgroundDark: Color(hex: "#0B0F12"),
        surfaceDark: Color(hex: "#111418"),
        textPrimaryDark: Color(hex: "#F5F7FA"),
        textSecondaryDark: Color(hex: "#A3AAB8")
        , success: Color(hex: "#16A34A")
        , warning: Color(hex: "#D97706")
        , error: Color(hex: "#DC2626")
        , info: Color(hex: "#0EA5E9")
        , separator: Color.black.opacity(0.08)
        , border: Color.black.opacity(0.12)
        , successDark: Color(hex: "#22C55E")
        , warningDark: Color(hex: "#F59E0B")
        , errorDark: Color(hex: "#EF4444")
        , infoDark: Color(hex: "#38BDF8")
        , separatorDark: Color.white.opacity(0.10)
        , borderDark: Color.white.opacity(0.16)
    )

    static let slateMinimal = AppTheme(
        id: "slate-minimal",
        name: "Slate Minimal",
        primary: Color(hex: "#0EA5E9"),
        secondary: Color(hex: "#14B8A6"),
        accent: Color(hex: "#38BDF8"),
        background: Color(hex: "#F7F9FB"),
        surface: .white,
        textPrimary: Color(hex: "#0B1220"),
        textSecondary: Color(hex: "#6B7280"),
        backgroundDark: Color(hex: "#0B0F12"),
        surfaceDark: Color(hex: "#111418"),
        textPrimaryDark: Color(hex: "#F5F7FA"),
        textSecondaryDark: Color(hex: "#A3AAB8")
        , success: Color(hex: "#16A34A")
        , warning: Color(hex: "#D97706")
        , error: Color(hex: "#DC2626")
        , info: Color(hex: "#0EA5E9")
        , separator: Color.black.opacity(0.08)
        , border: Color.black.opacity(0.12)
        , successDark: Color(hex: "#22C55E")
        , warningDark: Color(hex: "#F59E0B")
        , errorDark: Color(hex: "#EF4444")
        , infoDark: Color(hex: "#38BDF8")
        , separatorDark: Color.white.opacity(0.10)
        , borderDark: Color.white.opacity(0.16)
    )

    static let amberNoir = AppTheme(
        id: "amber-noir",
        name: "Amber Noir",
        primary: Color(hex: "#F59E0B"),
        secondary: Color(hex: "#10B981"),
        accent: Color(hex: "#FCD34D"),
        background: Color(hex: "#FFFDF7"),
        surface: .white,
        textPrimary: Color(hex: "#111827"),
        textSecondary: Color(hex: "#6B7280"),
        backgroundDark: Color(hex: "#0B0F12"),
        surfaceDark: Color(hex: "#111418"),
        textPrimaryDark: Color(hex: "#F5F7FA"),
        textSecondaryDark: Color(hex: "#A3AAB8")
        , success: Color(hex: "#16A34A")
        , warning: Color(hex: "#D97706")
        , error: Color(hex: "#DC2626")
        , info: Color(hex: "#0EA5E9")
        , separator: Color.black.opacity(0.08)
        , border: Color.black.opacity(0.12)
        , successDark: Color(hex: "#22C55E")
        , warningDark: Color(hex: "#F59E0B")
        , errorDark: Color(hex: "#EF4444")
        , infoDark: Color(hex: "#38BDF8")
        , separatorDark: Color.white.opacity(0.10)
        , borderDark: Color.white.opacity(0.16)
    )

    static let carbonNight = AppTheme(
        id: "carbon-night",
        name: "Carbon Night",
        primary: Color(hex: "#1F2937"),
        secondary: Color(hex: "#10B981"),
        accent: Color(hex: "#60A5FA"),
        background: Color(hex: "#0D1117"),
        surface: Color(hex: "#161B22"),
        textPrimary: Color(hex: "#E5E7EB"),
        textSecondary: Color(hex: "#9CA3AF"),
        backgroundDark: Color(hex: "#0B0F12"),
        surfaceDark: Color(hex: "#0F141A"),
        textPrimaryDark: Color(hex: "#F3F4F6"),
        textSecondaryDark: Color(hex: "#A3AAB8")
        , success: Color(hex: "#22C55E")
        , warning: Color(hex: "#F59E0B")
        , error: Color(hex: "#EF4444")
        , info: Color(hex: "#38BDF8")
        , separator: Color.white.opacity(0.12)
        , border: Color.white.opacity(0.18)
        , successDark: Color(hex: "#34D399")
        , warningDark: Color(hex: "#FBBF24")
        , errorDark: Color(hex: "#F87171")
        , infoDark: Color(hex: "#60A5FA")
        , separatorDark: Color.white.opacity(0.10)
        , borderDark: Color.white.opacity(0.16)
    )

    static let auroraMint = AppTheme(
        id: "aurora-mint",
        name: "Aurora Mint",
        primary: Color(hex: "#34D399"),
        secondary: Color(hex: "#22D3EE"),
        accent: Color(hex: "#A7F3D0"),
        background: Color(hex: "#F1FCF7"),
        surface: .white,
        textPrimary: Color(hex: "#0F172A"),
        textSecondary: Color(hex: "#64748B"),
        backgroundDark: Color(hex: "#0B0F12"),
        surfaceDark: Color(hex: "#111418"),
        textPrimaryDark: Color(hex: "#F5F7FA"),
        textSecondaryDark: Color(hex: "#A3AAB8")
        , success: Color(hex: "#16A34A")
        , warning: Color(hex: "#D97706")
        , error: Color(hex: "#DC2626")
        , info: Color(hex: "#0EA5E9")
        , separator: Color.black.opacity(0.08)
        , border: Color.black.opacity(0.12)
        , successDark: Color(hex: "#22C55E")
        , warningDark: Color(hex: "#F59E0B")
        , errorDark: Color(hex: "#EF4444")
        , infoDark: Color(hex: "#38BDF8")
        , separatorDark: Color.white.opacity(0.10)
        , borderDark: Color.white.opacity(0.16)
    )

    static let crimsonAlloy = AppTheme(
        id: "crimson-alloy",
        name: "Crimson Alloy",
        primary: Color(hex: "#EF4444"),
        secondary: Color(hex: "#F59E0B"),
        accent: Color(hex: "#FCA5A5"),
        background: Color(hex: "#FFF6F6"),
        surface: .white,
        textPrimary: Color(hex: "#111827"),
        textSecondary: Color(hex: "#6B7280"),
        backgroundDark: Color(hex: "#0B0F12"),
        surfaceDark: Color(hex: "#111418"),
        textPrimaryDark: Color(hex: "#F5F7FA"),
        textSecondaryDark: Color(hex: "#A3AAB8")
        , success: Color(hex: "#16A34A")
        , warning: Color(hex: "#D97706")
        , error: Color(hex: "#DC2626")
        , info: Color(hex: "#0EA5E9")
        , separator: Color.black.opacity(0.08)
        , border: Color.black.opacity(0.12)
        , successDark: Color(hex: "#22C55E")
        , warningDark: Color(hex: "#F59E0B")
        , errorDark: Color(hex: "#EF4444")
        , infoDark: Color(hex: "#38BDF8")
        , separatorDark: Color.white.opacity(0.10)
        , borderDark: Color.white.opacity(0.16)
    )

    static let desertDusk = AppTheme(
        id: "desert-dusk",
        name: "Desert Dusk",
        primary: Color(hex: "#D97706"),
        secondary: Color(hex: "#F59E0B"),
        accent: Color(hex: "#FDE68A"),
        background: Color(hex: "#FFFBEB"),
        surface: .white,
        textPrimary: Color(hex: "#1F2937"),
        textSecondary: Color(hex: "#6B7280"),
        backgroundDark: Color(hex: "#0B0F12"),
        surfaceDark: Color(hex: "#111418"),
        textPrimaryDark: Color(hex: "#F5F7FA"),
        textSecondaryDark: Color(hex: "#A3AAB8")
        , success: Color(hex: "#16A34A")
        , warning: Color(hex: "#D97706")
        , error: Color(hex: "#DC2626")
        , info: Color(hex: "#0EA5E9")
        , separator: Color.black.opacity(0.08)
        , border: Color.black.opacity(0.12)
        , successDark: Color(hex: "#22C55E")
        , warningDark: Color(hex: "#F59E0B")
        , errorDark: Color(hex: "#EF4444")
        , infoDark: Color(hex: "#38BDF8")
        , separatorDark: Color.white.opacity(0.10)
        , borderDark: Color.white.opacity(0.16)
    )

    static let steelBlue = AppTheme(
        id: "steel-blue",
        name: "Steel Blue",
        primary: Color(hex: "#2563EB"),
        secondary: Color(hex: "#4B5563"),
        accent: Color(hex: "#93C5FD"),
        background: Color(hex: "#F3F6FB"),
        surface: .white,
        textPrimary: Color(hex: "#0F172A"),
        textSecondary: Color(hex: "#6B7280"),
        backgroundDark: Color(hex: "#0B0F12"),
        surfaceDark: Color(hex: "#111418"),
        textPrimaryDark: Color(hex: "#F5F7FA"),
        textSecondaryDark: Color(hex: "#A3AAB8")
        , success: Color(hex: "#16A34A")
        , warning: Color(hex: "#D97706")
        , error: Color(hex: "#DC2626")
        , info: Color(hex: "#0EA5E9")
        , separator: Color.black.opacity(0.08)
        , border: Color.black.opacity(0.12)
        , successDark: Color(hex: "#22C55E")
        , warningDark: Color(hex: "#F59E0B")
        , errorDark: Color(hex: "#EF4444")
        , infoDark: Color(hex: "#38BDF8")
        , separatorDark: Color.white.opacity(0.10)
        , borderDark: Color.white.opacity(0.16)
    )

    static let orchidLuxe = AppTheme(
        id: "orchid-luxe",
        name: "Orchid Luxe",
        primary: Color(hex: "#7C3AED"),
        secondary: Color(hex: "#06B6D4"),
        accent: Color(hex: "#F0ABFC"),
        background: Color(hex: "#F8F5FF"),
        surface: .white,
        textPrimary: Color(hex: "#0F172A"),
        textSecondary: Color(hex: "#64748B"),
        backgroundDark: Color(hex: "#0B0F12"),
        surfaceDark: Color(hex: "#111418"),
        textPrimaryDark: Color(hex: "#F5F7FA"),
        textSecondaryDark: Color(hex: "#A3AAB8")
        , success: Color(hex: "#16A34A")
        , warning: Color(hex: "#D97706")
        , error: Color(hex: "#DC2626")
        , info: Color(hex: "#0EA5E9")
        , separator: Color.black.opacity(0.08)
        , border: Color.black.opacity(0.12)
        , successDark: Color(hex: "#22C55E")
        , warningDark: Color(hex: "#F59E0B")
        , errorDark: Color(hex: "#EF4444")
        , infoDark: Color(hex: "#38BDF8")
        , separatorDark: Color.white.opacity(0.10)
        , borderDark: Color.white.opacity(0.16)
    )

    static let all: [AppTheme] = [
        .drewSpaceman,
        .oceanBreeze,
        .sunsetGlow,
        .forestCalm,
        .royalIndigo,
        .slateMinimal,
        .amberNoir,
        .carbonNight,
        .auroraMint,
        .crimsonAlloy,
        .desertDusk,
        .steelBlue,
        .orchidLuxe
    ]
}

@MainActor
final class ThemeManager: ObservableObject {
    @AppStorage("selectedThemeID") private var selectedThemeID: String = AppTheme.drewSpaceman.id
    @Published var current: AppTheme = .drewSpaceman

    init() {
        if let match = AppTheme.all.first(where: { $0.id == selectedThemeID }) {
            current = match
        }
    }

    func setTheme(_ theme: AppTheme) {
        #if os(iOS)
        let generator = UIImpactFeedbackGenerator(style: .light)
        generator.impactOccurred()
        #endif
        withAnimation(.easeInOut(duration: 0.2)) {
            current = theme
            selectedThemeID = theme.id
        }
    }
}

private struct ThemeKey: EnvironmentKey {
    static let defaultValue: AppTheme = .drewSpaceman
}

private struct ThemeManagerKey: EnvironmentKey {
    static let defaultValue: ThemeManager? = nil
}

extension EnvironmentValues {
    var appTheme: AppTheme {
        get { self[ThemeKey.self] }
        set { self[ThemeKey.self] = newValue }
    }
    var themeManager: ThemeManager? {
        get { self[ThemeManagerKey.self] }
        set { self[ThemeManagerKey.self] = newValue }
    }
}

extension View {
    func appTheme(_ theme: AppTheme) -> some View {
        environment(\.appTheme, theme)
            .tint(theme.primary)
    }
}

extension View {
    /// Injects ThemeManager into the environment for easier access.
    func appThemeManager(_ manager: ThemeManager) -> some View {
        environment(\.themeManager, manager)
            .environmentObject(manager)
    }

    /// A convenience wrapper for a card-like background with border and padding.
    func themedCard(theme: AppTheme, scheme: ColorScheme, cornerRadius: CGFloat = 12, padding: CGFloat = 12) -> some View {
        self
            .padding(padding)
            .background(
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .fill(theme.surface(for: scheme))
            )
            .overlay(
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .stroke(theme.border(for: scheme), lineWidth: 1)
            )
    }

    /// A thin divider that adapts to the theme and scheme.
    func themedSeparator(theme: AppTheme, scheme: ColorScheme, lineWidth: CGFloat = 1) -> some View {
        Rectangle()
            .fill(theme.separator(for: scheme))
            .frame(height: lineWidth)
    }
}

extension View {
    /// Applies a themed surface background and appropriate foreground style automatically.
    func themedSurface(_ theme: AppTheme, scheme: ColorScheme) -> some View {
        self
            .background(theme.surface(for: scheme))
            .foregroundStyle(theme.textPrimary(for: scheme))
    }
}

struct ThemedSeparator: View {
    let theme: AppTheme
    #if os(iOS)
    private let scale: CGFloat = UIScreen.main.scale
    #else
    private let scale: CGFloat = 2.0
    #endif
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        Rectangle()
            .fill(theme.separator(for: scheme))
            .frame(height: 1 / max(scale, 1))
    }
}

extension Color {
    init(hex: String) {
        let hex = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var int: UInt64 = 0
        Scanner(string: hex).scanHexInt64(&int)
        let a, r, g, b: UInt64
        switch hex.count {
        case 3: // RGB (12-bit)
            (a, r, g, b) = (255, (int >> 8) * 17, (int >> 4 & 0xF) * 17, (int & 0xF) * 17)
        case 6: // RGB (24-bit)
            (a, r, g, b) = (255, int >> 16, int >> 8 & 0xFF, int & 0xFF)
        case 8: // ARGB (32-bit)
            (a, r, g, b) = (int >> 24, int >> 16 & 0xFF, int >> 8 & 0xFF, int & 0xFF)
        default:
            (a, r, g, b) = (255, 0, 0, 0)
        }
        self.init(.sRGB, red: Double(r)/255, green: Double(g)/255, blue: Double(b)/255, opacity: Double(a)/255)
    }
}

// Optional: A simple ThemePicker to preview/apply the theme now
struct ThemePickerView: View {
    @EnvironmentObject var themeManager: ThemeManager

    var body: some View {
        List(AppTheme.all) { theme in
            HStack(spacing: 12) {
                Circle().fill(theme.primary).frame(width: 18, height: 18)
                Circle().fill(theme.secondary).frame(width: 18, height: 18)
                Circle().fill(theme.accent).frame(width: 18, height: 18)
                Text(theme.name)
                    .foregroundStyle(.primary)
                Spacer()
                if theme == themeManager.current {
                    Image(systemName: "checkmark")
                        .foregroundStyle(.secondary)
                }
            }
            .contentShape(Rectangle())
            .onTapGesture { themeManager.setTheme(theme) }
            .listRowBackground(Color.clear)
        }
        .navigationTitle("Theme")
    }
}

// MARK: - Themed Controls

enum ThemedButtonKind {
    case primary
    case secondary
    case destructive
}

struct ThemedButtonStyle: ButtonStyle {
    let theme: AppTheme
    let scheme: ColorScheme
    let kind: ThemedButtonKind

    func makeBody(configuration: Configuration) -> some View {
        let bg: Color
        let fg: Color
        let border: Color
        switch kind {
        case .primary:
            bg = theme.primary
            fg = theme.textPrimary(for: scheme).opacity(0.95)
            border = theme.primary.opacity(0.0)
        case .secondary:
            bg = theme.surface(for: scheme)
            fg = theme.textPrimary(for: scheme)
            border = theme.border(for: scheme)
        case .destructive:
            bg = theme.error(for: scheme)
            fg = theme.textPrimary(for: scheme).opacity(0.95)
            border = theme.error(for: scheme).opacity(0.0)
        }

        return configuration.label
            .font(.headline)
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
            .background(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .fill(bg.opacity(configuration.isPressed ? 0.85 : 1.0))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .stroke(border, lineWidth: kind == .secondary ? 1 : 0)
            )
            .foregroundStyle(kind == .secondary ? fg : Color.white)
            .scaleEffect(configuration.isPressed ? 0.98 : 1.0)
            .animation(.easeInOut(duration: 0.12), value: configuration.isPressed)
    }
}

struct ThemedTextFieldStyle: TextFieldStyle {
    let theme: AppTheme
    let scheme: ColorScheme

    func _body(configuration: TextField<_Label>) -> some View {
        configuration
            .padding(10)
            .background(
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .fill(theme.surface(for: scheme))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .stroke(theme.border(for: scheme), lineWidth: 1)
            )
            .foregroundStyle(theme.textPrimary(for: scheme))
    }
}

// Small demo wrapper for preview state
private struct ThemePreviewDemo: View {
    @State private var text: String = ""
    let manager: ThemeManager
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        VStack(spacing: 16) {
            TextField("Enter something", text: $text)
                .textFieldStyle(ThemedTextFieldStyle(theme: manager.current, scheme: scheme))

            HStack(spacing: 12) {
                Button("Primary") {}
                    .buttonStyle(ThemedButtonStyle(theme: manager.current, scheme: scheme, kind: .primary))
                Button("Secondary") {}
                    .buttonStyle(ThemedButtonStyle(theme: manager.current, scheme: scheme, kind: .secondary))
                Button("Delete") {}
                    .buttonStyle(ThemedButtonStyle(theme: manager.current, scheme: scheme, kind: .destructive))
            }
        }
    }
}

#Preview("Theme System Preview") {
    let manager = ThemeManager()
    NavigationStack {
        VStack(spacing: 16) {
            Text("Primary text")
            Text("Secondary text").foregroundStyle(manager.current.textSecondary)
            HStack {
                Circle().fill(manager.current.success).frame(width: 14, height: 14)
                Circle().fill(manager.current.warning).frame(width: 14, height: 14)
                Circle().fill(manager.current.error).frame(width: 14, height: 14)
                Circle().fill(manager.current.info).frame(width: 14, height: 14)
            }
            .overlay(RoundedRectangle(cornerRadius: 8).stroke(manager.current.border, lineWidth: 1))
            ThemedSeparator(theme: manager.current)
            NavigationLink("Pick Theme") {
                ThemePickerView()
                    .environmentObject(manager)
            }
            ThemedSeparator(theme: manager.current)
            ThemePreviewDemo(manager: manager)
        }
        .padding()
        .toolbarTitleDisplayMode(.inline)
        .navigationTitle("Themes")
        .appTheme(manager.current)
        .appThemeManager(manager)
    }
}

