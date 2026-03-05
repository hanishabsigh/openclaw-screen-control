import Foundation

class WebSocketClient: NSObject, URLSessionWebSocketDelegate {
    private var webSocket: URLSessionWebSocket?
    weak var delegate: WebSocketClientDelegate?
    
    func connect(to url: URL) {
        let session = URLSession(configuration: .default, delegate: self, delegateQueue: OperationQueue())
        webSocket = session.webSocketTask(with: url)
        webSocket?.resume()
        
        receiveMessage()
    }
    
    private func receiveMessage() {
        webSocket?.receive { [weak self] result in
            switch result {
            case .success(let message):
                switch message {
                case .string(let text):
                    self?.delegate?.didReceiveMessage(text)
                case .data(let data):
                    self?.delegate?.didReceiveData(data)
                @unknown default:
                    break
                }
                self?.receiveMessage()
                
            case .failure(let error):
                self?.delegate?.didFailWithError(error)
            }
        }
    }
    
    func send(_ message: String) async throws {
        try await webSocket?.send(.string(message))
    }
    
    func disconnect() {
        webSocket?.cancel(with: .goingAway, reason: nil)
    }
}

protocol WebSocketClientDelegate: AnyObject {
    func didReceiveMessage(_ message: String)
    func didReceiveData(_ data: Data)
    func didFailWithError(_ error: Error)
}
