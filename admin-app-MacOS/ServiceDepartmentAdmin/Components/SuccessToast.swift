//
//  SuccessToast.swift
//  ServiceDepartmentAdmin
//
//  Created on 2025-01-20.
//

import SwiftUI

/// Toast notification for displaying success messages
struct SuccessToast: View {
    let message: String
    @Binding var isPresented: Bool
    @State private var offset: CGFloat = -100
    
    var body: some View {
        VStack {
            if isPresented {
                HStack(spacing: 12) {
                    Image(systemName: "checkmark.circle.fill")
                        .foregroundColor(.green)
                        .font(.title3)
                    
                    Text(message)
                        .font(.body)
                        .foregroundColor(.primary)
                    
                    Spacer()
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
                .background(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .fill(.regularMaterial)
                        .shadow(color: .black.opacity(0.1), radius: 8, y: 4)
                )
                .padding(.horizontal, 20)
                .offset(y: offset)
                .transition(.move(edge: .top).combined(with: .opacity))
                .onAppear {
                    withAnimation(.spring(response: 0.4, dampingFraction: 0.8)) {
                        offset = 0
                    }
                    
                    // Auto-dismiss after 3 seconds
                    DispatchQueue.main.asyncAfter(deadline: .now() + 3) {
                        dismiss()
                    }
                }
            }
            
            Spacer()
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .allowsHitTesting(false)
    }
    
    private func dismiss() {
        withAnimation(.spring(response: 0.3, dampingFraction: 0.8)) {
            offset = -100
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) {
            isPresented = false
        }
    }
}

/// View modifier for adding success toast functionality
struct SuccessToastModifier: ViewModifier {
    @Binding var isPresented: Bool
    let message: String
    
    func body(content: Content) -> some View {
        ZStack {
            content
            if isPresented {
                SuccessToast(message: message, isPresented: $isPresented)
            }
        }
    }
}

extension View {
    /// Adds success toast notification capability
    /// - Parameters:
    ///   - isPresented: Binding to control toast visibility
    ///   - message: Success message to display
    func successToast(isPresented: Binding<Bool>, message: String) -> some View {
        modifier(SuccessToastModifier(isPresented: isPresented, message: message))
    }
}

#Preview {
    struct PreviewWrapper: View {
        @State private var showToast = false
        
        var body: some View {
            VStack {
                Button("Show Success Toast") {
                    showToast = true
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .successToast(isPresented: $showToast, message: "Operation completed successfully!")
        }
    }
    
    return PreviewWrapper()
}

