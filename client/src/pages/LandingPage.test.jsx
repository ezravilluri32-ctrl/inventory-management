import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AuthContext } from "../features/auth/AuthContext.js";
import { AuthProvider } from "../features/auth/AuthProvider.jsx";
import LandingPage from "./LandingPage.jsx";

describe("LandingPage", () => {
  it('has zero text and zero buttons in the body, with full-screen background video and interactive Apogee-style nav', () => {
    const { container } = render(
      <AuthProvider>
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      </AuthProvider>,
    )

    // 1. Navigation contains brand and actions
    expect(screen.getAllByText(/Vasundhara/i).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /Contact/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Book Now/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeInTheDocument()

    // 2. Landing page body element has background video, ZERO text and ZERO buttons
    const bodyElement = container.querySelector('main.landing-body')
    expect(bodyElement).toBeInTheDocument()

    // Must contain video
    const videoElement = bodyElement.querySelector('video')
    expect(videoElement).toBeInTheDocument()
    expect(videoElement).toHaveAttribute('src', '/hero-video.mp4')

    // Must have ZERO buttons in the body
    expect(bodyElement.querySelector('button')).toBeNull()

    // Must have ZERO text in the body
    expect(bodyElement.textContent.trim()).toBe('')

    // 3. Clicking "Book Now" in nav opens booking modal with fields
    fireEvent.click(screen.getByRole('button', { name: /Book Now/i }))
    expect(screen.getByLabelText(/Full Name/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Phone \/ WhatsApp/i)).toBeInTheDocument()

    // 4. Clicking "Contact" in nav opens contact modal with fields
    fireEvent.click(screen.getByRole('button', { name: /Contact/i }))
    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Message/i)).toBeInTheDocument()
  })

  it("allows opening the Sign In modal on the landing page and toggling to Register", () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      </AuthProvider>,
    );

    // Click Sign In in the glassmorphic nav
    fireEvent.click(screen.getByRole("button", { name: /^Sign In$/i }));

    // Modal opens with email and password inputs
    expect(screen.getByLabelText(/^Email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Sign In →/i }),
    ).toBeInTheDocument();

    // Can toggle to Register mode
    fireEvent.click(screen.getByRole("button", { name: /Create an account/i }));
    expect(
      screen.getByRole("button", { name: /Create Account →/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Confirm Password/i)).toBeInTheDocument();
  });

  it("renders Business OS and Sign Out buttons when user is authenticated, and handles sign out", async () => {
    const mockSetUser = vi.fn();
    const fakeUser = { id: 1, email: "owner@vasundhara.com", role: "admin" };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });

    render(
      <AuthContext.Provider
        value={{
          user: fakeUser,
          setUser: mockSetUser,
          isLoading: false,
          error: "",
          clearError: vi.fn(),
        }}
      >
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    // Check Business OS link and Sign Out button
    expect(
      screen.getByRole("link", { name: /Business OS/i }),
    ).toBeInTheDocument();
    const signOutBtn = screen.getByRole("button", { name: /Sign Out/i });
    expect(signOutBtn).toBeInTheDocument();

    // Click Sign Out
    fireEvent.click(signOutBtn);

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith("/api/auth/logout", {
        method: "POST",
      });
      expect(mockSetUser).toHaveBeenCalledWith(null);
    });
  });
});
