export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="de">
            <body style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem' }}>
                {children}
            </body>
        </html>
    );
}

export const metadata = {
    title: 'Deepkit + Next.js Proof-of-Concept',
};
