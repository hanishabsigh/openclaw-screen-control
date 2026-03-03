// swift-tools-version:5.5
import PackageDescription

let package = Package(
    name: "OpenClawScreenControl",
    platforms: [
        .macOS(.v11)
    ],
    dependencies: [
    ],
    targets: [
        .executableTarget(
            name: "OpenClawScreenControl",
            dependencies: [],
            path: "OpenClawScreenControl"
        ),
        .testTarget(
            name: "OpenClawScreenControlTests",
            dependencies: ["OpenClawScreenControl"],
            path: "Tests"
        )
    ]
)
