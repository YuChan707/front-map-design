import {
  Component,
  Output,
  EventEmitter,
  HostListener,
  ElementRef,
  inject,
  signal,
  Input,
} from '@angular/core';
import { CommonModule } from '@angular/common';

export type MenuAction = 'add' | 'edit' | 'undo' | 'redo' | 'save';

@Component({
  selector: 'app-dropdown-menu',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dropdown-menu.component.html',
  styleUrl: './dropdown-menu.component.css',
})
export class DropdownMenuComponent {
  @Input() canUndo = false;
  @Input() canRedo = false;
  @Input() editMode = false;

  @Output() action = new EventEmitter<MenuAction>();

  isOpen = signal(false);
  private elRef = inject(ElementRef);

  toggle(): void {
    this.isOpen.update(v => !v);
  }

  emit(a: MenuAction): void {
    this.isOpen.set(false);
    this.action.emit(a);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(e: MouseEvent): void {
    if (!this.elRef.nativeElement.contains(e.target)) {
      this.isOpen.set(false);
    }
  }
}
