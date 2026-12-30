import { MessageCircle } from 'lucide-react';
import { useGracieAI } from '../context';
import GracieChat from './GracieChat';

/**
 * Floating entry point to the chat. Kept out of the city's own layers so it
 * survives whatever the Pixi scene is doing underneath.
 */
export default function GracieChatLauncher() {
	const { chatOpen, toggleChat, closeChat } = useGracieAI();

	return (
		<>
			<button
				type="button"
				className="gracieLauncher"
				onClick={toggleChat}
				aria-expanded={chatOpen}
				aria-label={chatOpen ? 'Close Ask Gracie' : 'Ask Gracie'}
				title="Ask Gracie"
			>
				<MessageCircle className="size-5" aria-hidden="true" />
			</button>
			<GracieChat open={chatOpen} onClose={closeChat} />
		</>
	);
}
